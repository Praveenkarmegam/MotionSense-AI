import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  AudioLines,
  ChartNoAxesColumn,
  BookOpen,
  Menu,
  X,
  RefreshCw,
  Cpu,
} from "lucide-react";

const pages = [
  ["/", "Activity analysis", AudioLines],
  ["/performance", "Model performance", ChartNoAxesColumn],
  ["/about", "About", BookOpen],
];

function Brand() {
  return (
    <NavLink to="/" className="brand">
      <img src="/pulse.svg" width="34" height="34" alt="" />
      <span>
        MotionSense <em>AI</em>
      </span>
    </NavLink>
  );
}

function Navigation({ health, close }) {
  const { data, error, retry } = health;
  return (
    <>
      <div className="rail-head" onClick={close}>
        <Brand />
        {close && (
          <button className="icon-button" aria-label="Close navigation">
            <X size={19} />
          </button>
        )}
      </div>
      <div className="side-label">Workspace</div>
      <nav aria-label="Main">
        {pages.map(([path, label, Icon]) => (
          <NavLink key={path} to={path} onClick={close}>
            <Icon size={19} />
            {label}
          </NavLink>
        ))}
      </nav>
      <section className="model-state" aria-label="Model status">
        <div className="model-identity">
          <span>
            <Cpu size={22} aria-hidden />
          </span>
          <div>
            <strong>1D CNN</strong>
            <small>CPU inference</small>
          </div>
        </div>
        <div className="model-status">
          <span
            className={"health " + (data?.ready ? "ready" : "")}
            role="status"
          >
            <i />
            {error
              ? "API offline"
              : !data
                ? "Checking…"
                : data.ready
                  ? "Model ready"
                  : "Not ready"}
          </span>
          {(error || (data && !data.ready)) && (
            <button onClick={retry} aria-label="Retry health check">
              <RefreshCw size={14} aria-hidden /> Retry
            </button>
          )}
        </div>
      </section>
    </>
  );
}

export default function Sidebar({ health }) {
  const drawer = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title =
      (pages.find(([path]) => path === pathname)?.[1] || "Home") +
      " · MotionSense AI";
  }, [pathname]);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1001px)");
    const close = () => drawer.current.close();
    media.addEventListener("change", close);
    return () => media.removeEventListener("change", close);
  }, []);
  return (
    <>
      <aside className="rail">
        <Navigation health={health} />
      </aside>
      <header className="mobile-bar">
        <button
          aria-label="Open navigation"
          className="icon-button"
          onClick={() => drawer.current.showModal()}
        >
          <Menu size={21} />
        </button>
        <Brand />
        <span className={"health " + (health.data?.ready ? "ready" : "")}>
          <i />
          {health.data?.ready
            ? "Model ready"
            : health.error
              ? "Offline"
              : health.data
                ? "Not ready"
                : "Checking…"}
        </span>
      </header>
      <dialog
        className="drawer"
        aria-label="Navigation"
        ref={drawer}
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current.close();
        }}
      >
        <div className="rail">
          <Navigation health={health} close={() => drawer.current.close()} />
        </div>
      </dialog>
    </>
  );
}
