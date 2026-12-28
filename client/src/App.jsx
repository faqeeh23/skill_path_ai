import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router";
import PublicLayout from "./layouts/PublicLayout";
import ErrorPage from "./pages/ErrorPage";
import ExplorePaths from "./pages/explore/ExplorePaths";
import Guard from "./routes/Guard";
import StudentSetupGate from "./routes/StudentSetupGate";
import LegacyRedirect from "./routes/LegacyRedirect";
import CatalogPathDetail from "./pages/explore/CatalogPathDetail";
import LoadingScreen from "./components/ui/LoadingScreen";
import "./styles/WorkspaceUi.css";
import "./styles/Shell.css";
import "./styles/Interface.css";
import "./styles/CorbelDesign.css";

const Home = lazy(() => import("./pages/Home"));
const Workspace = lazy(() => import("./layouts/Workspace"));
const ServiceInformation = lazy(() => import("./pages/ServiceInformation"));
const BillingPage = lazy(() => import("./features/subscription/BillingPage"));
const Pricing = lazy(() => import("./features/subscription/Pricing"));
const Checkout = lazy(() => import("./features/subscription/Checkout"));
const ForgotPassword = lazy(
  () => import("./features/auth/pages/ForgotPassword"),
);
const ResetPassword = lazy(() => import("./features/auth/pages/ResetPassword"));
const Register = lazy(() => import("./features/auth/pages/Register"));
const VerifyEmail = lazy(() => import("./features/auth/pages/VerifyEmail"));
const Login = lazy(() => import("./features/auth/pages/Login"));
const Onboarding = lazy(() => import("./features/student/pages/Onboarding"));
const StudentDashboard = lazy(
  () => import("./features/student/StudentDashboard"),
);
const LearningPaths = lazy(
  () => import("./features/student/pages/LearningPaths"),
);
const SkillProfile = lazy(
  () => import("./features/student/pages/SkillProfile"),
);
const Notifications = lazy(
  () => import("./features/student/pages/Notifications"),
);
const Profile = lazy(() => import("./features/student/pages/Profile"));
const Settings = lazy(() => import("./features/student/pages/Settings"));
const Lesson = lazy(() => import("./features/student/pages/LessonPage"));
const Assessment = lazy(
  () => import("./features/student/pages/AssessmentPage"),
);
const Projects = lazy(
  () => import("./features/student/pages/ProjectProposals"),
);
const ProgressPage = lazy(
  () => import("./features/student/pages/ProgressPage"),
);
const InstructorWorkspace = lazy(
  () => import("./features/instructor/InstructorWorkspace"),
);
import "./features/learning/learning-ui.css";

const Readiness = lazy(() => import("./features/admin/pages/Readiness"));
const AdminOverview = lazy(() => import("./features/admin/pages/Overview"));
const AdminUsers = lazy(() => import("./features/admin/pages/Users"));
const AdminInstructors = lazy(
  () => import("./features/admin/pages/Instructors"),
);
const AdminStudents = lazy(() => import("./features/admin/pages/Students"));
const AdminQuizzes = lazy(() => import("./features/admin/pages/Quizzes"));
const PlacementAssessments = lazy(() => import("./features/admin/pages/PlacementAssessments"));
const AdminEnrollments = lazy(
  () => import("./features/admin/pages/Enrollments"),
);
const AdminProjects = lazy(() => import("./features/admin/pages/Projects"));
const AdminCurriculum = lazy(() => import("./features/admin/pages/Curriculum"));
const CurriculumRedirect = lazy(() =>
  import("./features/admin/pages/Curriculum").then(
    ({ CurriculumRedirect }) => ({ default: CurriculumRedirect }),
  ),
);
const AdminCareerGoals = lazy(
  () => import("./features/admin/pages/CareerGoals"),
);
const AdminSkills = lazy(() => import("./features/admin/pages/Skills"));
const AdminLearningPaths = lazy(
  () => import("./features/admin/pages/LearningPaths"),
);
const AdminPlatformContent = lazy(
  () => import("./features/admin/pages/PlatformContent"),
);
const AdminSubscriptions = lazy(
  () => import("./features/admin/pages/Subscriptions"),
);
const AdminAnalytics = lazy(() => import("./features/admin/pages/Analytics"));

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingScreen fullPage message="Loading SkillPath AI…" />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<Home />} />
            <Route path="paths" element={<ExplorePaths />} />
            <Route path="paths/:pathId" element={<CatalogPathDetail />} />
            <Route path="register" element={<Register />} />
            <Route
              path="service-information"
              element={<ServiceInformation />}
            />
            <Route
              path="privacy-information"
              element={<ServiceInformation privacy />}
            />
            <Route path="login" element={<Login />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />
            <Route
              path="verify-email"
              element={
                <Guard requireVerified={false}>
                  <VerifyEmail />
                </Guard>
              }
            />
            <Route path="unauthorized" element={<ErrorPage status={401} />} />
            <Route path="forbidden" element={<ErrorPage status={403} />} />
            <Route path="*" element={<ErrorPage />} />
          </Route>
          <Route element={<Outlet />}>
            <Route element={<PublicLayout />}>
              <Route path="pricing" element={<Pricing />} />
              <Route path="checkout" element={<Checkout />} />
              <Route path="choose-plan" element={<Guard role="student"><BillingPage choosePlan /></Guard>} />
              <Route path="manage-plan" element={<Guard role="student"><BillingPage standalone /></Guard>} />
              <Route path="choose-path" element={<Guard role="student"><StudentSetupGate selectingPath><Outlet /></StudentSetupGate></Guard>}>
                <Route index element={<ExplorePaths basePath="/choose-path" firstPath />} />
                <Route path=":pathId" element={<CatalogPathDetail firstPath />} />
              </Route>
              <Route path="billing/:result" element={<Guard role="student"><BillingPage standalone /></Guard>} />
              <Route
                path="onboarding"
                element={
                  <Guard role="student">
                    <Navigate to="/dashboard/onboarding" replace />
                  </Guard>
                }
              />
            </Route>
            <Route
              path="dashboard"
              element={
                <Guard role="student">
                  <StudentSetupGate><Workspace /></StudentSetupGate>
                </Guard>
              }
            >
              <Route index element={<StudentDashboard />} />
              <Route path="onboarding" element={<Onboarding />} />
              <Route path="path" element={<LearningPaths />} />
              <Route
                path="explore"
                element={<ExplorePaths basePath="/dashboard/explore" />}
              />
              <Route
                path="explore/:pathId"
                element={<CatalogPathDetail dashboard />}
              />
              <Route path="lessons/:lessonId" element={<Lesson />} />
              <Route path="assessment" element={<Assessment />} />
              <Route path="skills" element={<SkillProfile />} />
              <Route path="progress" element={<ProgressPage />} />
              <Route path="projects" element={<Projects />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="profile" element={<Profile />} />
              <Route path="settings" element={<Settings />} />
              <Route path="billing" element={<BillingPage />} />
              <Route
                path="goals"
                element={<Navigate to="/dashboard/explore" replace />}
              />
              <Route path="*" element={<ErrorPage />} />
            </Route>
            <Route
              path="assessment/initial"
              element={<Navigate to="/dashboard/onboarding" replace />}
            />
            <Route
              path="learn/:enrollmentId"
              element={
                <LegacyRedirect
                  to="/dashboard/path"
                  parameter="enrollmentId"
                  query="enrollment"
                />
              }
            />
            <Route
              path="lessons/:lessonId"
              element={
                <Guard role="student">
                  <StudentSetupGate><Workspace /></StudentSetupGate>
                </Guard>
              }
            >
              <Route index element={<Lesson />} />
            </Route>
            <Route
              path="quizzes/:quizId"
              element={
                <LegacyRedirect
                  to="/dashboard/assessment"
                  parameter="quizId"
                  query="quiz"
                />
              }
            />
            <Route
              path="skills"
              element={<Navigate to="/dashboard/skills" replace />}
            />
            <Route
              path="projects/:enrollmentId"
              element={
                <LegacyRedirect
                  to="/dashboard/projects"
                  parameter="enrollmentId"
                  query="enrollment"
                />
              }
            />
            <Route
              path="settings"
              element={<Navigate to="/dashboard/settings" replace />}
            />
            <Route
              path="instructor"
              element={
                <Guard role="instructor">
                  <Workspace role="instructor" />
                </Guard>
              }
            >
              <Route index element={<InstructorWorkspace />} />
              <Route
                path="notifications"
                element={<Notifications instructor />}
              />
              {[
                "paths",
                "lessons",
                "resources",
                "quizzes",
                "students",
                "projects",
              ].map((p) => (
                <Route key={p} path={p} element={<InstructorWorkspace />} />
              ))}
              <Route path="*" element={<ErrorPage />} />
            </Route>
          </Route>
          <Route
            path="admin"
            element={
              <Guard role="admin">
                <Workspace role="admin" />
              </Guard>
            }
          >
            <Route
              element={
                <Suspense fallback={<LoadingScreen />}>
                  <Outlet />
                </Suspense>
              }
            >
              <Route index element={<AdminOverview />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="instructors" element={<AdminInstructors />} />
              <Route path="students" element={<AdminStudents />} />
              <Route path="curriculum" element={<AdminCurriculum />}>
                <Route index element={<CurriculumRedirect />} />
                <Route path="paths" element={<AdminLearningPaths />} />
                <Route path="readiness" element={<Readiness />} />
                <Route path="goals" element={<AdminCareerGoals />} />
                <Route path="skills" element={<AdminSkills />} />
              </Route>
              <Route path="paths" element={<CurriculumRedirect />} />
              <Route
                path="goals"
                element={<CurriculumRedirect section="goals" />}
              />
              <Route
                path="skills"
                element={<CurriculumRedirect section="skills" />}
              />
              <Route path="content" element={<AdminPlatformContent />} />
              <Route path="assessments" element={<AdminQuizzes />} />
              <Route path="placement-assessments" element={<PlacementAssessments />} />
              <Route path="enrollments" element={<AdminEnrollments />} />
              <Route path="projects" element={<AdminProjects />} />
              <Route path="subscriptions" element={<AdminSubscriptions />} />
              <Route path="analytics" element={<AdminAnalytics />} />
              <Route path="notifications" element={<Notifications />} />
            </Route>
            <Route path="*" element={<ErrorPage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
