import { Link } from "react-router-dom";
import {
  AudioLines,
  Smartphone,
  ListChecks,
  SlidersHorizontal,
  Network,
  ScanLine,
  ChartNoAxesColumn,
  Play,
} from "lucide-react";
import { Architecture, percent } from "../components/common";
import MotionFigure from "../components/MotionFigure";
import SampleTrace from "../components/SampleTrace";
import "../styles/about.css";

const workflow = [
  [Smartphone, "Sensor data"],
  [ListChecks, "Validation"],
  [SlidersHorizontal, "Preprocessing"],
  [Network, "1D CNN"],
  [ScanLine, "Prediction"],
  [ChartNoAxesColumn, "Visualization"],
];

export default function About({ info }) {
  return (
    <article className="about">
      <header className="about-cover">
        <div className="about-width">
          <div className="cover-copy">
            <div className="eyebrow">
              <AudioLines size={18} />
              Human activity recognition
            </div>
            <h1>About MotionSense AI</h1>
            <p>
              Can a phone tell walking from climbing stairs? MotionSense AI uses
              2.56 seconds of motion data to recognize six activities without a
              camera.
            </p>
            <Link to="/" className="try-analysis">
              <Play size={16} fill="currentColor" />
              Analyze a recording
            </Link>
          </div>
          <MotionFigure />
        </div>
      </header>

      <SampleTrace />

      <section className="about-process">
        <div className="about-width">
          <h2>From sensor data to prediction</h2>
          <ol className="workflow">
            {workflow.map(([Icon, step]) => (
              <li key={step}>
                <span>
                  <Icon size={22} />
                </span>
                {step}
              </li>
            ))}
          </ol>
          <p>
            The API checks the column order and numeric values, then turns 128
            rows into nine channels of float32 readings. The network looks for
            patterns over time. Softmax converts its six outputs into scores,
            and the dashboard shows the highest-scoring activity alongside the
            signals.
          </p>
        </div>
      </section>

      <div className="about-width research">
        <section>
          <h2>Training data</h2>
          <div>
            <p>
              For the UCI HAR study, 30 volunteers wore a smartphone at the
              waist. Its accelerometer captured movement and gravity in g, and
              its gyroscope measured rotation in rad/s. Body acceleration, total
              acceleration and angular velocity each have X, Y and Z components.
            </p>
            <p>
              The 10,299 overlapping recordings include 5,879 for fitting, 1,473
              for validation and 2,947 for testing. The fitting and validation
              groups used different participants. The demo takes the first,
              middle and last test recording for each activity, including
              mistakes.
            </p>
          </div>
        </section>
        <section>
          <h2>Model performance</h2>
          <div>
            {info && (
              <p className="about-score">
                <strong>{percent(info.accuracy)}</strong> accuracy on the
                held-out test set
              </p>
            )}
            <p>
              Sitting and standing are the hardest to tell apart. A phone at the
              waist may move very little in either posture. The model always
              picks one of six activities, even when the recording shows
              something else. Confidence does not guarantee a correct
              prediction.
            </p>
            <p>
              Use recordings preprocessed like UCI HAR. The app adds no
              normalization and does not capture live data. It is an educational
              tool, not a medical or safety system.
            </p>
            <Link to="/performance" className="about-link">
              View model performance
            </Link>
          </div>
        </section>
        <section>
          <h2>Under the hood</h2>
          <div>
            <p>
              FastAPI and Uvicorn serve the PyTorch model. Pydantic, NumPy and
              Pandas handle data, and scikit-learn evaluates predictions. The
              interface uses React, Vite, Tailwind CSS, React Router, Axios,
              Recharts and Lucide.
            </p>
            <p>
              Recordings are not saved. Optional Gemini summaries use only the
              six labeled scores.
            </p>
            <details>
              <summary>Model architecture and training</summary>
              <Architecture info={info} />
              <p>
                Training used Adam and cross-entropy. The checkpoint reached its
                lowest validation loss at epoch 15.
              </p>
            </details>
          </div>
        </section>
        <section className="credits">
          <h2>Dataset &amp; credits</h2>
          <div>
            <p>
              Reyes-Ortiz, Anguita, Ghio, Oneto &amp; Parra (2013).{" "}
              <a href="https://doi.org/10.24432/C54S4K">
                Human Activity Recognition Using Smartphones
              </a>
              , UCI Machine Learning Repository. See also Anguita et al., A
              Public Domain Dataset for Human Activity Recognition Using
              Smartphones, ESANN 2013.
            </p>
            <p>
              UCI lists{" "}
              <a href="https://creativecommons.org/licenses/by/4.0/">
                CC BY 4.0
              </a>
              . The archive includes an older noncommercial notice. Test windows
              are selected and reformatted locally; review terms before
              redistribution. Libraries retain their own licenses. No separate
              project license is declared.
            </p>
          </div>
        </section>
      </div>
    </article>
  );
}
