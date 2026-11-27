import { createHash } from 'crypto';
import { Router } from 'express';
import { FieldPath, FieldValue } from 'firebase-admin/firestore';

const COPY_BATCH_SIZE = 199;
const MAX_TARGETS = 50;
const SYNC_FIELDS = new Set([
  'question',
  'options',
  'correctAnswer',
  'explanation',
]);

function isDocumentId(value) {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 200 &&
    !value.includes('/')
  );
}

function sameValue(left, right) {
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => sameValue(value, right[index]))
    );
  }
  return left === right;
}

function copiedCourseId(sourceCourseId, departmentId) {
  const hash = createHash('sha256')
    .update(`${sourceCourseId}:${departmentId}`)
    .digest('hex')
    .slice(0, 32);
  return `copy_${hash}`;
}

async function findExistingCopy(firestore, sourceCourseId, departmentId) {
  const snapshot = await firestore
    .collection('courses')
    .where('copiedFrom', '==', sourceCourseId)
    .get();
  return snapshot.docs.find(
    (document) => document.data().department === departmentId,
  );
}

async function createOrResumeCopy(
  firestore,
  sourceCourseId,
  sourceCourseData,
  departmentId,
) {
  const existing = await findExistingCopy(
    firestore,
    sourceCourseId,
    departmentId,
  );
  if (existing) return existing.ref;

  const departmentSnapshot = await firestore
    .collection('departments')
    .doc(departmentId)
    .get();
  if (!departmentSnapshot.exists) {
    const error = new Error('A selected department could not be found.');
    error.statusCode = 400;
    throw error;
  }

  const sourceQuestions = firestore
    .collection('questions')
    .where('courseId', '==', sourceCourseId);
  const countSnapshot = await sourceQuestions.count().get();
  const totalQuestionCount = countSnapshot.data().count;
  const destinationRef = firestore
    .collection('courses')
    .doc(copiedCourseId(sourceCourseId, departmentId));
  const destinationData = {
    ...sourceCourseData,
    department: departmentId,
    faculty: departmentSnapshot.data().facultyId,
    copiedFrom: sourceCourseId,
    questionCount: 0,
    copyStatus: 'copying',
    copyCursor: null,
    copiedQuestionCount: 0,
    copyTotalQuestionCount: totalQuestionCount,
    createdAt: FieldValue.serverTimestamp(),
  };
  await firestore.runTransaction(async (transaction) => {
    const destinationSnapshot = await transaction.get(destinationRef);
    if (!destinationSnapshot.exists) {
      transaction.create(destinationRef, destinationData);
    }
  });
  return destinationRef;
}

async function copyNextQuestionBatch(firestore, sourceCourseId, destinationRef) {
  const destinationSnapshot = await destinationRef.get();
  if (!destinationSnapshot.exists) {
    throw new Error('The course copy could not be found.');
  }
  const destinationData = destinationSnapshot.data();
  if (destinationData.copyStatus !== 'copying') {
    return {
      status: 'complete',
      copiedQuestionCount: destinationData.questionCount || 0,
      totalQuestionCount: destinationData.questionCount || 0,
      courseId: destinationRef.id,
    };
  }

  let sourceQuery = firestore
    .collection('questions')
    .where('courseId', '==', sourceCourseId)
    .orderBy(FieldPath.documentId())
    .limit(COPY_BATCH_SIZE);
  if (destinationData.copyCursor) {
    sourceQuery = sourceQuery.startAfter(destinationData.copyCursor);
  }
  const sourceQuestions = await sourceQuery.get();
  const nextCount =
    (destinationData.copiedQuestionCount || 0) + sourceQuestions.size;
  const lastQuestion =
    sourceQuestions.docs[sourceQuestions.docs.length - 1] || null;
  const isComplete = sourceQuestions.size < COPY_BATCH_SIZE;

  const committed = await firestore.runTransaction(async (transaction) => {
    const currentDestination = await transaction.get(destinationRef);
    if (!currentDestination.exists) {
      throw new Error('The course copy could not be found.');
    }
    const currentData = currentDestination.data();
    if (
      currentData.copyStatus !== 'copying' ||
      currentData.copyCursor !== (destinationData.copyCursor || null)
    ) {
      return false;
    }

    for (const sourceDocument of sourceQuestions.docs) {
      const sourceData = sourceDocument.data();
      const copyGroupId = sourceData.copyGroupId || sourceDocument.id;
      if (!sourceData.copyGroupId) {
        transaction.update(sourceDocument.ref, { copyGroupId });
      }
      const copiedQuestionRef = firestore
        .collection('questions')
        .doc(`${destinationRef.id}_${sourceDocument.id}`);
      transaction.create(copiedQuestionRef, {
        ...sourceData,
        courseId: destinationRef.id,
        department: destinationData.department,
        faculty: destinationData.faculty,
        copyGroupId,
        sourceQuestionId: sourceDocument.id,
      });
    }

    if (isComplete) {
      transaction.update(destinationRef, {
        questionCount: nextCount,
        copyStatus: 'complete',
        copiedQuestionCount: FieldValue.delete(),
        copyTotalQuestionCount: FieldValue.delete(),
        copyCursor: FieldValue.delete(),
      });
    } else {
      transaction.update(destinationRef, {
        questionCount: nextCount,
        copiedQuestionCount: nextCount,
        copyCursor: lastQuestion.id,
      });
    }
    return true;
  });

  if (!committed) {
    const latest = (await destinationRef.get()).data();
    return {
      status: latest.copyStatus,
      copiedQuestionCount: latest.questionCount || 0,
      totalQuestionCount:
        latest.copyTotalQuestionCount ?? latest.questionCount ?? 0,
      courseId: destinationRef.id,
    };
  }

  return {
    status: isComplete ? 'complete' : 'copying',
    copiedQuestionCount: nextCount,
    totalQuestionCount: isComplete
      ? nextCount
      : destinationData.copyTotalQuestionCount || nextCount,
    courseId: destinationRef.id,
  };
}

function validateSyncRequest(body) {
  const { changedFields, previousValues, targetQuestionIds } = body || {};
  if (
    !changedFields ||
    typeof changedFields !== 'object' ||
    Array.isArray(changedFields) ||
    !previousValues ||
    typeof previousValues !== 'object' ||
    Array.isArray(previousValues) ||
    !Array.isArray(targetQuestionIds) ||
    targetQuestionIds.length < 1 ||
    targetQuestionIds.length > 100 ||
    targetQuestionIds.some((id) => !isDocumentId(id)) ||
    new Set(targetQuestionIds).size !== targetQuestionIds.length
  ) {
    return false;
  }

  const fields = Object.keys(changedFields);
  const isValidFieldValue = (field) => {
    if (field === 'options') {
      return (
        Array.isArray(changedFields[field]) &&
        changedFields[field].every((value) => typeof value === 'string') &&
        Array.isArray(previousValues[field]) &&
        previousValues[field].every((value) => typeof value === 'string')
      );
    }
    if (field === 'correctAnswer') {
      return (
        Number.isInteger(changedFields[field]) &&
        Number.isInteger(previousValues[field])
      );
    }
    return (
      typeof changedFields[field] === 'string' &&
      (typeof previousValues[field] === 'string' ||
        (field === 'explanation' && previousValues[field] === null))
    );
  };
  return (
    fields.length > 0 &&
    fields.every(
      (field) =>
        SYNC_FIELDS.has(field) &&
        Object.prototype.hasOwnProperty.call(previousValues, field) &&
        isValidFieldValue(field),
    ) &&
    Object.keys(previousValues).every((field) => fields.includes(field))
  );
}

export function makeAdminContentRouter({
  firestore,
  authenticateFirebaseToken,
  requireAdminRole,
  adminRequestLimiter,
}) {
  const router = Router();
  const adminOnly = [
    authenticateFirebaseToken,
    adminRequestLimiter,
    requireAdminRole,
  ];

  router.post('/courses/:courseId/copy', ...adminOnly, async (req, res) => {
    const { courseId } = req.params;
    const targetDepartmentIds = req.body?.targetDepartmentIds;
    if (
      !isDocumentId(courseId) ||
      !Array.isArray(targetDepartmentIds) ||
      targetDepartmentIds.length < 1 ||
      targetDepartmentIds.length > MAX_TARGETS ||
      targetDepartmentIds.some((id) => !isDocumentId(id)) ||
      new Set(targetDepartmentIds).size !== targetDepartmentIds.length
    ) {
      return res.status(400).json({
        error: 'Choose one or more valid target departments.',
        errorCode: 'BAD_REQUEST',
      });
    }

    try {
      const sourceCourseRef = firestore.collection('courses').doc(courseId);
      const sourceCourseSnapshot = await sourceCourseRef.get();
      if (!sourceCourseSnapshot.exists) {
        return res.status(404).json({
          error: 'The source course could not be found.',
          errorCode: 'NOT_FOUND',
        });
      }
      const sourceCourseData = sourceCourseSnapshot.data();
      if (sourceCourseData.copyStatus === 'copying') {
        return res.status(409).json({
          error: 'Wait for this course copy to finish before copying it again.',
          errorCode: 'COPY_IN_PROGRESS',
        });
      }
      if (targetDepartmentIds.includes(sourceCourseData.department)) {
        return res.status(400).json({
          error: 'The source course department cannot be a copy target.',
          errorCode: 'BAD_REQUEST',
        });
      }
      const targetDepartmentSnapshots = await Promise.all(
        targetDepartmentIds.map((id) =>
          firestore.collection('departments').doc(id).get(),
        ),
      );
      if (targetDepartmentSnapshots.some((snapshot) => !snapshot.exists)) {
        return res.status(400).json({
          error: 'A selected department could not be found.',
          errorCode: 'BAD_REQUEST',
        });
      }
      const targetDepartments = new Map(
        targetDepartmentSnapshots.map((snapshot) => [
          snapshot.id,
          snapshot.data(),
        ]),
      );
      const results = [];

      for (const departmentId of targetDepartmentIds) {
        const existing = await findExistingCopy(
          firestore,
          courseId,
          departmentId,
        );
        if (existing && existing.data().copyStatus !== 'copying') {
          results.push({
            departmentId,
            departmentName: targetDepartments.get(departmentId)?.name || departmentId,
            status: 'skipped',
            reason: 'already_exists',
            courseId: existing.id,
            copiedQuestionCount: existing.data().questionCount || 0,
          });
          continue;
        }

        const destinationRef =
          existing?.ref ||
          (await createOrResumeCopy(
            firestore,
            courseId,
            sourceCourseData,
            departmentId,
          ));
        const progress = await copyNextQuestionBatch(
          firestore,
          courseId,
          destinationRef,
        );
        results.push({
          departmentId,
          departmentName: targetDepartments.get(departmentId)?.name || departmentId,
          ...progress,
        });
      }
      return res.json({ results });
    } catch (error) {
      console.error('Admin course copy failed:', error);
      return res.status(Number(error.statusCode) || 500).json({
        error:
          error.statusCode === 400
            ? error.message
            : 'The course copy could not be processed. Retry to resume safely.',
        errorCode: error.statusCode === 400 ? 'BAD_REQUEST' : 'SERVER_ERROR',
      });
    }
  });

  router.post('/questions/:questionId/sync', ...adminOnly, async (req, res) => {
    const { questionId } = req.params;
    const {
      changedFields,
      previousValues,
      targetQuestionIds,
      overwriteTargetQuestionIds = [],
    } = req.body || {};
    if (
      !isDocumentId(questionId) ||
      !validateSyncRequest(req.body) ||
      !Array.isArray(overwriteTargetQuestionIds) ||
      overwriteTargetQuestionIds.length > 100 ||
      new Set(overwriteTargetQuestionIds).size !==
        overwriteTargetQuestionIds.length ||
      targetQuestionIds?.includes(questionId) ||
      overwriteTargetQuestionIds.some(
        (id) =>
          !isDocumentId(id) || !targetQuestionIds.includes(id),
      )
    ) {
      return res.status(400).json({
        error: 'The question sync request is invalid.',
        errorCode: 'BAD_REQUEST',
      });
    }

    try {
      const sourceSnapshot = await firestore
        .collection('questions')
        .doc(questionId)
        .get();
      if (!sourceSnapshot.exists) {
        return res.status(404).json({
          error: 'The source question could not be found.',
          errorCode: 'NOT_FOUND',
        });
      }
      const copyGroupId = sourceSnapshot.data().copyGroupId;
      if (!copyGroupId) {
        return res.status(409).json({
          error: 'This question has no linked copies to sync.',
          errorCode: 'NO_COPY_GROUP',
        });
      }

      const applied = [];
      const skipped = [];
      for (const targetQuestionId of targetQuestionIds) {
        const targetRef = firestore
          .collection('questions')
          .doc(targetQuestionId);
        const outcome = await firestore.runTransaction(
          async (transaction) => {
            const targetSnapshot = await transaction.get(targetRef);
            if (
              !targetSnapshot.exists ||
              targetSnapshot.data().copyGroupId !== copyGroupId
            ) {
              return { status: 'not_in_copy_group' };
            }

            const target = targetSnapshot.data();
            const alreadyApplied = Object.keys(changedFields).every((field) =>
              sameValue(target[field] ?? null, changedFields[field]),
            );
            if (alreadyApplied) {
              return {
                status: 'applied',
                alreadyApplied: true,
                courseId: target.courseId,
                departmentId: target.department,
              };
            }
            const differingFields = Object.keys(changedFields).filter(
              (field) =>
                !sameValue(target[field] ?? null, previousValues[field]),
            );
            if (
              differingFields.length &&
              !overwriteTargetQuestionIds.includes(targetQuestionId)
            ) {
              return {
                status: 'value_changed',
                differingFields,
                courseId: target.courseId,
                departmentId: target.department,
              };
            }
            transaction.update(targetRef, {
              ...changedFields,
              updatedAt: FieldValue.serverTimestamp(),
              updatedBy: req.firebaseUser.uid,
            });
            return {
              status: 'applied',
              courseId: target.courseId,
              departmentId: target.department,
            };
          },
        );
        const result = { targetQuestionId, ...outcome };
        if (outcome.status === 'applied') applied.push(result);
        else skipped.push(result);
      }
      return res.json({ applied, skipped });
    } catch (error) {
      console.error('Admin question sync failed:', error);
      return res.status(500).json({
        error: 'Question changes could not be synced. Please retry.',
        errorCode: 'SERVER_ERROR',
      });
    }
  });

  return router;
}
