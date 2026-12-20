import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";
export function AboutPage() {
  usePageTitle("About LearnML");
  return (
    <div className="studio">
      <div className="studiohead">
        <div>
          <h1>
            How machines learn<span>.</span>
          </h1>
          <p>
            Task 02 · AI & Machine Learning internship · InAmigos Foundation
          </p>
        </div>
      </div>
      <div className="bench">
        <section className="paper">
          <strong>Built by Mulla Tahoor Irfan</strong>
          <p>
            Electronics & Computer Science
            <br />
            Anjuman-I-Islam’s Kalsekar Technical Campus
          </p>
          <p>
            This student project explores how examples shape decisions.
            Predictions run in your browser. Your drawings and messages are not
            uploaded. Lessons, quiz attempts and playground points use local
            storage.
          </p>
          <p>
            Use sample messages. These models can make mistakes and should not
            be used for safety decisions.
          </p>
        </section>
        <section className="paper">
          <strong>Data & methods</strong>
          <p>
            <a href="https://yann.lecun.com/exdb/mnist/">MNIST</a> · LeCun,
            Cortes & Burges. A two-hidden-layer neural network reads greyscale
            handwriting.
          </p>
          <p>
            <a href="https://doi.org/10.24432/C5CC84">
              UCI SMS Spam Collection
            </a>{" "}
            · Almeida & Hidalgo. English texts were normalised and deduplicated
            before a stratified split. A TF-IDF Naive Bayes classifier was
            fitted to the training set.
          </p>
          <p>
            <a download="MovieLens.txt" href="/models/MovieLens.txt">
              MovieLens latest-small · dataset terms
            </a>
            . Genre data and rating counts from GroupLens are provided under the
            same research-use terms. Harper & Konstan (2015),{" "}
            <a href="https://doi.org/10.1145/2827872">The MovieLens Datasets</a>
            .
          </p>
        </section>
      </div>
      <div className="jump">
        <Link to="/experiments">Open experiments →</Link>
        <Link to="/playground">Open playground →</Link>
      </div>
    </div>
  );
}
