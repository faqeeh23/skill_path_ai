import { useLanguage } from "../hooks/useLanguage";
import { Outlet, useLocation } from "react-router"
import { PageEntrance } from "../components/ui/WorkspacePrimitives"
import { Suspense } from "react"
import LoadingScreen from "../components/ui/LoadingScreen"
import Navbar from "../components/layaout/Navbar"
import Footer from "../components/layaout/Footer"

export default function PublicLayout() {
  const { t } = useLanguage();
    const { pathname } = useLocation()
    return (
        <div className="app-shell corbel-site" data-home={pathname === "/"}>
            <a className="skip-link" href="#main-content">{t("Skip to content", "تخطَّ إلى المحتوى")}</a>
            <Navbar/>
            <main className="app-main" id="main-content" tabIndex={-1}>
                <Suspense fallback={<LoadingScreen />}>
                    <PageEntrance key={pathname}><Outlet/></PageEntrance>
                </Suspense>
            </main>
            <Footer/>
        </div>
    )
}
