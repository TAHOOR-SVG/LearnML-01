import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  RotateCcw,
  PenLine,
  Mail,
  Clapperboard,
  ScatterChart,
  ListChecks,
} from "lucide-react";
import { stops, useJourney, clear } from "../components/Journey";
import { usePageTitle } from "../hooks/usePageTitle";
import examples from "../data/warmup.json";
const icons = [PenLine, Mail, Clapperboard, ScatterChart, ListChecks];
function ReadDigit() {
  return (
    <svg
      viewBox="0 0 500 340"
      role="img"
      aria-label="The drawing is shrunk to a pixel grid so a model can recognise the number seven."
      className="ink-art"
    >
      <defs>
        <pattern
          id="papergrid"
          width="19"
          height="19"
          patternUnits="userSpaceOnUse"
        >
          <path d="M19 0H0V19" stroke="#c0d6d0" strokeWidth="1.1" fill="none" />
        </pattern>
        <pattern
          id="artdots"
          width="11"
          height="11"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="5" cy="5" r="1" fill="#c4d7d5" />
        </pattern>
      </defs>
      <rect width="500" height="340" rx="26" fill="#e6f3ef" />
      <rect width="500" height="340" rx="26" fill="url(#artdots)" />
      <g transform="rotate(-8 155 157)">
        <rect x="55" y="64" width="194" height="201" rx="8" fill="#b8d6cf" />
        <rect
          x="49"
          y="57"
          width="194"
          height="201"
          rx="8"
          fill="#fffef8"
          stroke="#799e94"
        />
        <rect
          x="49"
          y="57"
          width="194"
          height="201"
          rx="8"
          fill="url(#papergrid)"
        />
        <path d="M104 45l86 4 -3 28 -86 -4z" fill="#f7dd92" opacity=".9" />
        <path
          d="M93 112Q140 103 203 111 Q160 150 132 218"
          fill="none"
          stroke="#184f47"
          strokeWidth="15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g transform="translate(28 216) rotate(-36)">
        <rect width="137" height="20" rx="4" fill="#ffb54c" stroke="#80502c" />
        <rect y="10" width="136" height="9" fill="#e99b34" />
        <path d="M137 0l32 10 -32 10Z" fill="#ffe5bc" stroke="#855427" />
        <path d="M158 6l13 4 -13 4Z" fill="#1b403a" />
        <rect width="17" height="20" rx="3" fill="#ec836b" />
        <rect x="16" width="11" height="20" fill="#fff9df" stroke="#956b51" />
      </g>
      <path
        d="M243 158q32 -30 60 -2m-16 1 18 1 -4 -16"
        fill="none"
        stroke="#14665b"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect
        x="318"
        y="83"
        width="146"
        height="157"
        rx="19"
        fill="#fff"
        stroke="#96c5b5"
        strokeWidth="1.5"
      />
      <g transform="translate(321 84) scale(5)">
        {examples[0].pixels.map((v, i) =>
          v > 4 ? (
            <rect
              key={i}
              x={i % 28}
              y={Math.floor(i / 28)}
              width=".93"
              height=".93"
              fill="#0e6756"
              opacity={v / 255}
            />
          ) : null,
        )}
      </g>
      <circle cx="453" cy="82" r="21" fill="#b7eaa1" stroke="#458463" />
      <path
        d="M443 82l7 7 14 -15"
        fill="none"
        stroke="#134937"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <g fill="#164f46" fontSize="16" fontWeight="750" textAnchor="middle">
        <text x="147" y="302">
          Your drawing
        </text>
        <text x="390" y="302">
          What AI sees
        </text>
      </g>
    </svg>
  );
}
export function HomePage() {
  usePageTitle("How machines learn");
  const done = useJourney(),
    n = [0, 1, 2, 3, 4].find((i) => !done.includes(i)) ?? 5;
  return (
    <div className="studio intro">
      <div className="welcome">
        <div>
          <div className="kicker">
            An interactive introduction to machine learning
          </div>
          <h1>
            How machines <em>learn</em>
          </h1>
          <p>
            Can a computer read your handwriting? Draw a number, see its guess,
            then find out how it learned from 60,000 examples.
          </p>
          <div className="startrow">
            <Link className="cta" to={stops[n][1]}>
              {n === 5
                ? "View my results"
                : done.length
                  ? "Continue · " + stops[n][0]
                  : "Start the first activity"}{" "}
              <ArrowRight size={20} />
            </Link>
          </div>
        </div>
        <ReadDigit />
      </div>
      <div className="pathhead">
        <h2>What you’ll try</h2>
        <span>{done.length} of 5 completed</span>
        {done.length > 0 && (
          <button
            onClick={() => {
              if (
                confirm(
                  "Clear activity checkmarks? Your quiz history and playground stay saved.",
                )
              )
                clear();
            }}
          >
            <RotateCcw size={16} />
            Start again
          </button>
        )}
      </div>
      <div className="trail">
        {stops.slice(0, 5).map(([name, url, desc], i) => {
          const Icon = icons[i];
          return (
            <Link key={name} className={"trailitem c" + i} to={url}>
              <span>
                <Icon size={23} />
              </span>
              <div>
                <b>
                  {i + 1}. {name}
                </b>
                <p>{desc}</p>
              </div>
              {done.includes(i) ? (
                <Check aria-label="Completed" />
              ) : (
                <ArrowRight size={19} />
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
