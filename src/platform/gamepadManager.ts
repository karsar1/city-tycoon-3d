export interface GamepadCommand {
  confirm?: boolean;
  cancel?: boolean;
  pause?: boolean;
  resetCamera?: boolean;
  cycleLeft?: boolean;
  cycleRight?: boolean;
  orbitX: number;
  orbitY: number;
  zoomDelta: number;
}

export class GamepadPoller {
  private prevButtons: boolean[] = [];

  poll(dt: number): GamepadCommand | null {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    const gp = pads.find((p) => p && p.connected);
    if (!gp) return null;

    const pressed = (idx: number): boolean => Boolean(gp.buttons[idx]?.pressed);
    const justPressed = (idx: number): boolean => pressed(idx) && !this.prevButtons[idx];

    const cmd: GamepadCommand = {
      confirm: justPressed(0),     // A / Cross
      cancel: justPressed(1),      // B / Circle
      resetCamera: justPressed(3), // Y / Triangle
      cycleLeft: justPressed(4),   // LB / L1
      cycleRight: justPressed(5),  // RB / R1
      pause: justPressed(9),       // Start / Options
      orbitX: 0,
      orbitY: 0,
      zoomDelta: 0,
    };

    // Deadzone filter
    const rx = Math.abs(gp.axes[2] ?? 0) > 0.18 ? (gp.axes[2] ?? 0) : 0;
    const ry = Math.abs(gp.axes[3] ?? 0) > 0.18 ? (gp.axes[3] ?? 0) : 0;
    const lt = gp.buttons[6]?.value ?? 0;
    const rt = gp.buttons[7]?.value ?? 0;

    cmd.orbitX = rx * dt * 1.8;
    cmd.orbitY = ry * dt * 1.1;
    cmd.zoomDelta = (lt - rt) * dt * 10;

    this.prevButtons = gp.buttons.map((b) => b.pressed);
    return cmd;
  }
}
