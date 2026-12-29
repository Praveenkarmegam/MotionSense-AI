import { useRef } from "react";
import {
  AudioLines,
  X,
  CircleHelp,
  MousePointerClick,
  FileUp,
  ChartSpline,
} from "lucide-react";

export default function Guide() {
  const ref = useRef(null);
  return (
    <>
      <button className="guide-link" onClick={() => ref.current.showModal()}>
        <CircleHelp size={17} />
        How to use
      </button>
      <dialog
        ref={ref}
        className="guide"
        aria-label="How to use MotionSense AI"
      >
        <div className="flex items-center justify-between gap-3">
          <h2>Try your first recording</h2>
          <button
            className="icon-button"
            aria-label="Close guide"
            onClick={() => ref.current.close()}
          >
            <X size={20} />
          </button>
        </div>
        <p>
          No phone or file needed. A real walking recording is analyzed when you
          open Activity analysis.
        </p>
        <ol>
          <li>
            <MousePointerClick />
            <div>
              <b>1. Choose a recording</b>Under Dataset sample, choose Sitting.
              Keep recording #32 selected. These are examples from the test
              dataset, not instructions to sit down.
            </div>
          </li>
          <li>
            <AudioLines />
            <div>
              <b>2. Click Analyze activity</b>The model predicts Standing for
              this example. The actual label is Sitting, so you’ll see
              Incorrect. Try Walking to compare.
            </div>
          </li>
          <li>
            <ChartSpline />
            <div>
              <b>3. Read the results</b>The highest score is the prediction.
              Confidence is not a guarantee. Switch the sensor chart to compare
              movement and rotation over 2.56 seconds.
            </div>
          </li>
          <li>
            <FileUp />
            <div>
              <b>Try a CSV instead</b>Choose Upload CSV, download the template,
              then upload it unchanged to try a real recording. Your own
              recording works too. Use the same nine columns and 128 rows at 50
              Hz. Raw phone logs need matching units and preprocessing.
            </div>
          </li>
        </ol>
        <button className="primary w-full" onClick={() => ref.current.close()}>
          Got it
        </button>
      </dialog>
    </>
  );
}
