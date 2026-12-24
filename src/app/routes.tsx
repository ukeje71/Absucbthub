import { createBrowserRouter, Navigate } from "react-router";
import { Splash } from "./screens/Splash";
import { Onboarding } from "./screens/Onboarding";
import { Login } from "./screens/Login";
import { Signup } from "./screens/Signup";
import { ForgotPassword } from "./screens/ForgotPassword";
import { Home } from "./screens/Home";
import { Library } from "./screens/Library";
import { LibraryLevels, LibrarySemesters } from "./screens/LibraryFlow";
import { CourseDetail } from "./screens/CourseDetail";
import { CBTPractice } from "./screens/CBTPractice";
import { Result } from "./screens/Result";
import { Saved } from "./screens/Saved";
import { Profile } from "./screens/Profile";
import { AdminProfile } from "./screens/AdminProfile";
import { AdminDashboard } from "./screens/AdminDashboard";
import { AdminUploadQuestionsPage } from "./screens/AdminUploadQuestionsPage";
import { AdminFacultiesPage } from "./screens/AdminFacultiesPage";
import { AdminDepartmentsPage } from "./screens/AdminDepartmentsPage";
import { AdminCoursesPage } from "./screens/AdminCoursesPage";
import { AdminEditQuestionsPage } from "./screens/AdminEditQuestionsPage";
import { AdminAcademicYearsPage } from "./screens/AdminAcademicYearsPage";
import { Leaderboard } from "./screens/Leaderboard";
import { CompleteProfile } from "./screens/CompleteProfile";
import { DepartmentCourses } from "./screens/DepartmentCourses";
import { ExamConfig } from "./screens/ExamConfig";
import { ExamInstructions } from "./screens/ExamInstructions";
import { MyProfileDetails } from "./screens/Myprofiledetails ";
import { Notifications } from "./screens/Notifications";
import { ChangePassword } from "./screens/ChangePassword";
import { Activation } from "./screens/Activation";
import { About } from "./screens/About";
import { AdminRequestsPage } from "./screens/AdminRequestsPage";
import { AdminDeviceResetPage } from "./screens/AdminDeviceResetPage";
import { History } from "./screens/History";
import { Analysis } from "./screens/Analysis";
import { AuthFlowGate } from "./components/AuthFlowGate";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: AuthFlowGate,
    children: [
      { index: true, Component: Splash },
      { path: "onboarding", Component: Onboarding },
      { path: "login", Component: Login },
      { path: "signup", Component: Signup },
      { path: "complete-profile", Component: CompleteProfile },
      {
        path: "select-faculty",
        element: <Navigate to="/complete-profile" replace />,
      },
      { path: "forgot-password", Component: ForgotPassword },
      { path: "home", Component: Home },
      { path: "library", Component: Library },
      {
        path: "library/faculty/:facultyId",
        element: <Navigate to="/library" replace />,
      },
      { path: "library/:departmentId", Component: LibraryLevels },
      { path: "library/:departmentId/:level", Component: LibrarySemesters },
      {
        path: "library/:departmentId/:level/:semester",
        Component: DepartmentCourses,
      },
      { path: "course/:courseId", Component: CourseDetail },
      { path: "course/:courseId/configure", Component: ExamConfig },
      { path: "course/:courseId/instructions", Component: ExamInstructions },
      { path: "cbt/:sessionId", Component: CBTPractice },
      { path: "result/:sessionId", Component: Result },
      { path: "saved", Component: Saved },
      { path: "profile", Component: Profile },
      { path: "profile/details", Component: MyProfileDetails },
      { path: "notifications", Component: Notifications },
      { path: "profile/change-password", Component: ChangePassword },
      { path: "activation", Component: Activation },
      { path: "about", Component: About },
      { path: "admin", Component: AdminDashboard },
      { path: "admin/upload-questions", Component: AdminUploadQuestionsPage },
      { path: "admin/faculties", Component: AdminFacultiesPage },
      { path: "admin/departments", Component: AdminDepartmentsPage },
      { path: "admin/courses", Component: AdminCoursesPage },
      { path: "admin/edit-questions", Component: AdminEditQuestionsPage },
      { path: "admin/academic-years", Component: AdminAcademicYearsPage },
      { path: "admin/requests", Component: AdminRequestsPage },
      { path: "admin/devices", Component: AdminDeviceResetPage },
      { path: "leaderboard", Component: Leaderboard },
      { path: "history", Component: History },
      { path: "analysis", Component: Analysis },
      { path: "analysis/:sessionId", Component: Analysis },
    ],
  },
]);
