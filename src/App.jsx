import Hero from "./sections/Hero.jsx";
import Pipeline from "./sections/Pipeline.jsx";
import Features from "./sections/Features.jsx";
import Segments from "./sections/Segments.jsx";
import Quality from "./sections/Quality.jsx";
import Privacy from "./sections/Privacy.jsx";
import Market from "./sections/Market.jsx";
import TaskTwo from "./sections/TaskTwo.jsx";

const nav = [
  ["pipeline", "Pipeline"],
  ["features", "Features"],
  ["segments", "Segments"],
  ["quality", "Quality flags"],
  ["privacy", "Privacy"],
  ["market", "Market"],
  ["task2", "Task 2"],
];

export default function App() {
  return (
    <>
      <nav className="topnav" aria-label="Sections">
        <div className="wrap">
          <a href="#top" className="brand">
            <i /> AlikeAudience data test
          </a>
          <ul>
            {nav.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`}>{label}</a>
              </li>
            ))}
          </ul>
        </div>
      </nav>
      <main id="top">
        <Hero />
        <Pipeline />
        <Features />
        <Segments />
        <Quality />
        <Privacy />
        <Market />
        <TaskTwo />
      </main>
      <footer className="footer">
        <div className="wrap">
          <p>
            Daniel Long · AlikeAudience Data Engineer skill test · all figures computed from the supplied file by the pipeline in this
            repository. The raw data is not published here.
          </p>
        </div>
      </footer>
    </>
  );
}
