import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import { Loading, ErrorBox } from "./components/common";
import { useData } from "./services/api";
import Analysis from "./pages/Analysis";
import About from "./pages/About";
const Performance = lazy(() => import("./pages/Performance"));
export default function App() {
  const health = useData("/health"),
    model = useData("/model/info");
  useEffect(() => {
    const check = () => health.retry();
    const timer = setInterval(() => {
      if (!document.hidden) check();
    }, 60000);
    window.addEventListener("online", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", check);
    };
  }, []);
  return (
    <>
      <Sidebar health={health} />
      <div className="workspace">
        <main className="wrap">
          {model.error && (
            <ErrorBox
              text={model.error}
              retry={() => {
                model.retry();
                health.retry();
              }}
            />
          )}
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route
                path="/"
                element={<Analysis info={model.data} health={health} />}
              />
              <Route
                path="/performance"
                element={<Performance info={model.data} />}
              />
              <Route path="/about" element={<About info={model.data} />} />
              <Route path="*" element={<Navigate replace to="/" />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </>
  );
}
