import { Link, NavLink } from "react-router-dom";
import { useJourney } from "./Journey";
import { BookOpen, Menu, X } from "lucide-react";
import { useState } from "react";
export function Navbar() {
  const done = useJourney(),
    [open, toggle] = useState(false);
  return (
    <header
      className="top"
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      <div>
        <Link to="/" className="logo" onClick={() => toggle(false)}>
          <BookOpen size={27} color="#086256" />
          LearnML
        </Link>
        {open && (
          <button
            className="backdropMenu"
            aria-label="Dismiss menu"
            onClick={() => toggle(false)}
          />
        )}
        <nav className={open ? "isopen" : ""} aria-label="Main menu">
          {[
            ["/", "Home"],
            ["/experiments", "Activities"],
            ["/playground", "Playground"],
            ["/quiz", "Quiz"],
            ["/learn", "Lessons"],
            ["/about", "About"],
          ].map(([path, label]) => (
            <NavLink onClick={() => toggle(false)} key={path} to={path}>
              {label}
            </NavLink>
          ))}
        </nav>
        <Link to="/recap" onClick={() => toggle(false)} className="counter">
          <i
            style={{
              background:
                "conic-gradient(#087164 " + done.length * 20 + "%,#dfE7e5 0)",
            }}
          />
          Progress {done.length}/5
        </Link>
        <button
          className="menuSwitch"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
