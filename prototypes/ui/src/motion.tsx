import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "./components/ui/button";

const media = matchMedia("(prefers-reduced-motion: reduce)");
export const Motion = createContext({
  playing: true,
  replay: 0,
  reduced: false,
  toggle: () => {},
  restart: () => {},
});

export function MotionPreview({
  children,
  active,
}: {
  children: ReactNode;
  active: boolean;
}) {
  const [reduced, setReduced] = useState(media.matches);
  const [playing, setPlaying] = useState(true);
  const [replay, setReplay] = useState(0);
  useEffect(() => {
    const sync = () => setReduced(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  function restart() {
    // Rewind only the preview animations. Keep form values and focus intact.
    for (const animation of document.getAnimations()) {
      if (
        animation instanceof CSSAnimation &&
        animation.animationName.startsWith("hf-")
      ) {
        animation.currentTime = 0;
      }
    }
    setReplay((n) => n + 1);
    setPlaying(true);
  }
  return (
    <Motion.Provider
      value={{
        playing,
        reduced,
        replay,
        toggle: () => setPlaying((v) => !v),
        restart,
      }}
    >
      <div
        data-motion={
          active && !reduced ? (playing ? "running" : "paused") : "off"
        }
      >
        {children}
      </div>
    </Motion.Provider>
  );
}

export function MotionControls() {
  const { playing, toggle, restart, reduced } = useContext(Motion);
  if (reduced) return null;
  const label = playing ? "暂停动效" : "继续动效";
  return (
    <section className="motion-controls" role="group" aria-label="动效控制">
      <Button variant="ghost" title={label} aria-label={label} onClick={toggle}>
        {playing ? <Pause /> : <Play />}
        <b>{playing ? "暂停" : "继续"}</b>
      </Button>
      <Button
        variant="ghost"
        title="重播动效"
        aria-label="重播动效"
        onClick={restart}
      >
        <RotateCcw />
        <b>重播</b>
      </Button>
    </section>
  );
}
