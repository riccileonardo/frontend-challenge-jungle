export interface ControlInputState {
  forward: boolean;
  turnLeft: boolean;
  turnRight: boolean;
  fireFront: boolean;
  fireLeft: boolean;
  fireRight: boolean;
}

export class InputController {
  private keysDown = new Set<string>();
  private touchState: ControlInputState = {
    forward: false,
    turnLeft: false,
    turnRight: false,
    fireFront: false,
    fireLeft: false,
    fireRight: false,
  };
  private enabled = false;
  private onPauseToggle?: () => void;

  constructor(onPauseToggle?: () => void) {
    this.onPauseToggle = onPauseToggle;
  }

  public attach(): void {
    if (this.enabled) return;
    this.enabled = true;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  public detach(): void {
    this.enabled = false;
    this.keysDown.clear();
    this.clearTouchState();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
  }

  public clearAll(): void {
    this.keysDown.clear();
    this.clearTouchState();
  }

  public clearTouchState(): void {
    this.touchState = {
      forward: false,
      turnLeft: false,
      turnRight: false,
      fireFront: false,
      fireLeft: false,
      fireRight: false,
    };
  }

  public setTouchControl(control: keyof ControlInputState, active: boolean): void {
    this.touchState[control] = active;
  }

  public getState(): ControlInputState {
    if (!this.enabled) {
      return {
        forward: false,
        turnLeft: false,
        turnRight: false,
        fireFront: false,
        fireLeft: false,
        fireRight: false,
      };
    }

    return {
      forward:
        this.touchState.forward ||
        this.keysDown.has('KeyW') ||
        this.keysDown.has('ArrowUp'),
      turnLeft:
        this.touchState.turnLeft ||
        this.keysDown.has('KeyA') ||
        this.keysDown.has('ArrowLeft'),
      turnRight:
        this.touchState.turnRight ||
        this.keysDown.has('KeyD') ||
        this.keysDown.has('ArrowRight'),
      fireFront: this.touchState.fireFront || this.keysDown.has('Space'),
      fireLeft: this.touchState.fireLeft || this.keysDown.has('KeyQ'),
      fireRight: this.touchState.fireRight || this.keysDown.has('KeyE'),
    };
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.enabled) return;

    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'SELECT' ||
        target.tagName === 'TEXTAREA')
    ) {
      return;
    }

    if (e.code === 'KeyP' || e.code === 'Escape') {
      e.preventDefault();
      this.onPauseToggle?.();
      return;
    }

    if (
      ['KeyW', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyQ', 'KeyE'].includes(
        e.code
      )
    ) {
      e.preventDefault();
      this.keysDown.add(e.code);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };
}
