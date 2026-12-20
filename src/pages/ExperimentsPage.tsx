import { Link } from "react-router-dom";
import { labs } from "../components/Studio";
import {
  DigitExperimentSvg,
  MovieExperimentSvg,
  SpamExperimentSvg,
} from "../assets/ExperimentIllustrations";
import { ArrowUpRight } from "lucide-react";
import { usePageTitle } from "../hooks/usePageTitle";
export function ExperimentsPage() {
  usePageTitle("Experiments");
  return (
    <div className="studio">
      <div className="studiohead">
        <h1>
          Pick a lab<span>.</span>
        </h1>
      </div>
      <div className="grid md:grid-cols-3 gap-4">
        {labs.map(([path, name, title, desc, algo], i) => {
          const Art = [
            DigitExperimentSvg,
            SpamExperimentSvg,
            MovieExperimentSvg,
          ][i];
          return (
            <Link
              className="paper hover:-translate-y-1 transition-transform"
              key={path}
              to={"/experiments/" + path}
            >
              <div className="row">
                <strong>
                  0{i + 1} / {name}
                </strong>
                <ArrowUpRight />
              </div>
              <Art className="w-full my-6" />
              <strong>{title}</strong>
              <p className="my-3">{desc}</p>
              <small>{algo}</small>
            </Link>
          );
        })}
      </div>
      <div className="jump">
        <Link to="/playground">
          Train your own classifier <ArrowUpRight />
        </Link>
        <Link to="/learn">
          Explore the lessons <ArrowUpRight />
        </Link>
      </div>
    </div>
  );
}
