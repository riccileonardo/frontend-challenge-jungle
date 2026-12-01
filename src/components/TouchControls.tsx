import type { ControlInputState } from '@/game/systems/InputController';

interface TouchControlsProps {
  onControlChange: (control: keyof ControlInputState, active: boolean) => void;
}

interface TouchButtonProps {
  label: string;
  iconSrc: string;
  testId: string;
  controlKey: keyof ControlInputState;
  onControlChange: (control: keyof ControlInputState, active: boolean) => void;
  sizeClass?: string;
}

function TouchActionButton({
  label,
  iconSrc,
  testId,
  controlKey,
  onControlChange,
  sizeClass = 'h-14 w-14',
}: TouchButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      data-testid={testId}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onControlChange(controlKey, true);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        onControlChange(controlKey, false);
      }}
      onPointerCancel={() => onControlChange(controlKey, false)}
      className={`flex ${sizeClass} touch-none select-none items-center justify-center rounded-full border-2 border-amber-400/60 bg-slate-900/80 shadow-lg backdrop-blur active:scale-95 active:border-amber-300 active:bg-amber-500/30`}
    >
      <img src={iconSrc} alt="" className="h-7 w-7 pointer-events-none" />
    </button>
  );
}

export function TouchControls({ onControlChange }: TouchControlsProps) {
  return (
    <div
      data-testid="touch-controls"
      className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex items-end justify-between px-4 sm:bottom-5 sm:px-6"
    >
      {/* Left Cluster: Steering & Sail */}
      <div className="pointer-events-auto flex flex-col items-center gap-2">
        <TouchActionButton
          label="Sail Forward"
          iconSrc="/assets/png/retina/ui/controls/icon_forward.png"
          testId="touch-forward"
          controlKey="forward"
          onControlChange={onControlChange}
        />
        <div className="flex items-center gap-3">
          <TouchActionButton
            label="Turn Left"
            iconSrc="/assets/png/retina/ui/controls/icon_turn_left.png"
            testId="touch-turn-left"
            controlKey="turnLeft"
            onControlChange={onControlChange}
          />
          <TouchActionButton
            label="Turn Right"
            iconSrc="/assets/png/retina/ui/controls/icon_turn_right.png"
            testId="touch-turn-right"
            controlKey="turnRight"
            onControlChange={onControlChange}
          />
        </div>
      </div>

      {/* Right Cluster: Cannons */}
      <div className="pointer-events-auto flex flex-col items-center gap-2">
        <TouchActionButton
          label="Fire Front Cannon"
          iconSrc="/assets/png/retina/ui/controls/icon_fire_front.png"
          testId="touch-fire-front"
          controlKey="fireFront"
          onControlChange={onControlChange}
        />
        <div className="flex items-center gap-3">
          <TouchActionButton
            label="Fire Port Broadside"
            iconSrc="/assets/png/retina/ui/controls/icon_fire_left.png"
            testId="touch-fire-left"
            controlKey="fireLeft"
            onControlChange={onControlChange}
          />
          <TouchActionButton
            label="Fire Starboard Broadside"
            iconSrc="/assets/png/retina/ui/controls/icon_fire_right.png"
            testId="touch-fire-right"
            controlKey="fireRight"
            onControlChange={onControlChange}
          />
        </div>
      </div>
    </div>
  );
}
