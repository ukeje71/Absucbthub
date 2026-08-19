import { createBrowserRouter } from 'react-router';
import { Splash } from './screens/Splash';
import { Onboarding } from './screens/Onboarding';
import { Login } from './screens/Login';
import { Signup } from './screens/Signup';
import { ForgotPassword } from './screens/ForgotPassword';
import { Home } from './screens/Home';
import { Library } from './screens/Library';
import { CourseDetail } from './screens/CourseDetail';
import { CBTPractice } from './screens/CBTPractice';
import { Result } from './screens/Result';
import { Saved } from './screens/Saved';
import { Profile } from './screens/Profile';
import { AdminProfile } from './screens/AdminProfile';
import { Leaderboard } from './screens/Leaderboard';
import { CompleteProfile } from './screens/CompleteProfile';
import { DepartmentCourses } from './screens/DepartmentCourses';
import { Faculties } from './screens/Faculties';
import { FacultyDepartments } from './screens/FacultyDepartments';
import { ExamConfig } from './screens/ExamConfig';
import { ExamInstructions } from './screens/ExamInstructions';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Splash,
  },
  {
    path: '/onboarding',
    Component: Onboarding,
  },
  {
    path: '/login',
    Component: Login,
  },
  {
    path: '/signup',
    Component: Signup,
  },
  {
    path: '/complete-profile',
    Component: CompleteProfile,
  },
  {
    path: '/forgot-password',
    Component: ForgotPassword,
  },
  {
    path: '/home',
    Component: Home,
  },
  {
    path: '/library',
    Component: Faculties,
  },
  {
    path: '/library/faculty/:facultyId',
    Component: FacultyDepartments,
  },
  {
    path: '/library/:departmentId',
    Component: DepartmentCourses,
  },
  {
    path: '/course/:courseId',
    Component: CourseDetail,
  },
  {
    path: '/course/:courseId/configure',
    Component: ExamConfig,
  },
  {
    path: '/course/:courseId/instructions',
    Component: ExamInstructions,
  },
  {
    path: '/cbt/:sessionId',
    Component: CBTPractice,
  },
  {
    path: '/result/:sessionId',
    Component: Result,
  },
  {
    path: '/saved',
    Component: Saved,
  },
  {
    path: '/profile',
    Component: Profile,
  },
  {
    path: '/admin',
    Component: AdminProfile,
  },
  {
    path: '/leaderboard',
    Component: Leaderboard,
  },
]);