import { ControllerSettings, ControllerVendor, GameAction } from '../types/game';

export interface UnifiedInputFrame {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward is +1)
  lookX: number; // delta/rate
  lookY: number;
  accelerate: number; // 0..1
  brake: number; // 0..1
  sprint: boolean;
  jump: boolean;
  crouch: boolean;
  handbrake: boolean;
  interactPressed: boolean;
  exitVehiclePressed: boolean;
  secondaryPressed: boolean;
  primaryPressed: boolean;
  prevEquipPressed: boolean;
  nextEquipPressed: boolean;
  openMapPressed: boolean;
  pausePressed: boolean;
  cameraResetPressed: boolean;
  hornPressed: boolean;
  dpadUpPressed: boolean;
  dpadDownPressed: boolean;
  dpadLeftPressed: boolean;
  dpadRightPressed: boolean;
  confirmPressed: boolean;
  backPressed: boolean;
  fightPressed: boolean;
  switchCharPressed: boolean;
  reloadPressed: boolean;
  aimHeld: boolean;
  flyUp: boolean;
  flyDown: boolean;
}

export interface ControllerStatus {
  connected: boolean;
  vendor: ControllerVendor;
  idName: string;
  axes: number[];
  pressedButtons: number[];
}

export function detectVendorFromId(id: string): ControllerVendor {
  const low = id.toLowerCase();
  if (low.includes('xbox') || low.includes('xinput') || low.includes('045e')) return 'xbox';
  if (
    low.includes('playstation') ||
    low.includes('dualshock') ||
    low.includes('dualsense') ||
    low.includes('054c') ||
    low.includes('wireless controller')
  ) {
    return 'playstation';
  }
  return 'generic';
}

export function getButtonLabel(action: GameAction, vendor: ControllerVendor): string {
  if (vendor === 'playstation') {
    switch (action) {
      case 'jump': return '✕';
      case 'back': return '○';
      case 'interact': return '□';
      case 'exitVehicle': return '△';
      case 'prevEquip': return 'L1';
      case 'nextEquip': return 'R1';
      case 'secondary': return 'L2';
      case 'primary': return 'R2';
      case 'openMap': return 'Share';
      case 'pause': return 'Options';
      case 'sprint': return 'L3';
      case 'cameraReset': return 'R3';
    }
  }
  if (vendor === 'xbox' || vendor === 'generic') {
    switch (action) {
      case 'jump': return 'A';
      case 'back': return 'B';
      case 'interact': return 'X';
      case 'exitVehicle': return 'Y';
      case 'prevEquip': return 'LB';
      case 'nextEquip': return 'RB';
      case 'secondary': return 'LT';
      case 'primary': return 'RT';
      case 'openMap': return 'View';
      case 'pause': return 'Menu';
      case 'sprint': return 'LS';
      case 'cameraReset': return 'RS';
    }
  }
  return '';
}

class InputManager {
  private keys = new Set<string>();
  private keyJustPressed = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private touchLookDelta = { x: 0, y: 0 };
  private touchButtons = {
    sprint: false,
    jump: false,
    crouch: false,
    accel: false,
    brake: false,
    steerLeft: false,
    steerRight: false,
    handbrake: false,
    flyUp: false,
    flyDown: false,
    aim: false,
  };
  private touchJustPressed = new Set<string>();
  private mouseRightDown = false;
  private prevGamepadButtons: boolean[] = [];
  private prevStickNav = { up: false, down: false, left: false, right: false };
  private inputMode: 'touch' | 'keyboard' | 'controller' = 'keyboard';
  private activeGamepad: Gamepad | null = null;
  private vendor: ControllerVendor = 'none';
  private onModeListeners = new Set<(mode: 'touch' | 'keyboard' | 'controller', vendor: ControllerVendor) => void>();
  private onRawButtonListeners = new Set<(buttonIndex: number) => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      if (isTouchDevice) this.inputMode = 'touch';

      window.addEventListener('keydown', this.handleKeyDown);
      window.addEventListener('keyup', this.handleKeyUp);
      window.addEventListener('pointerdown', this.handlePointerDown);
      window.addEventListener('pointerup', this.handlePointerUp);
      window.addEventListener('gamepadconnected', this.handleGamepadConnected);
      window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    }
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      this.setMode('touch');
    }
    if (e.button === 2) this.mouseRightDown = true;
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (e.button === 2) this.mouseRightDown = false;
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    // Ignore movement keys when typing in chat input
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.code === 'Escape') {
        this.keyJustPressed.add('Escape');
      }
      return;
    }
    if (!this.keys.has(e.code)) {
      this.keyJustPressed.add(e.code);
    }
    this.keys.add(e.code);
    this.setMode('keyboard');
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleGamepadConnected = (e: GamepadEvent) => {
    this.activeGamepad = e.gamepad;
    this.vendor = detectVendorFromId(e.gamepad.id);
    this.setMode('controller');
  };

  private handleGamepadDisconnected = () => {
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) as Gamepad[] : [];
    if (pads.length > 0) {
      this.activeGamepad = pads[0];
      this.vendor = detectVendorFromId(pads[0].id);
    } else {
      this.activeGamepad = null;
      this.vendor = 'none';
      const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      this.setMode(isTouchDevice ? 'touch' : 'keyboard');
    }
  };

  private setMode(mode: 'touch' | 'keyboard' | 'controller') {
    if (this.inputMode !== mode) {
      this.inputMode = mode;
      for (const cb of this.onModeListeners) cb(mode, this.vendor);
    }
  }

  subscribeMode(cb: (mode: 'touch' | 'keyboard' | 'controller', vendor: ControllerVendor) => void): () => void {
    this.onModeListeners.add(cb);
    cb(this.inputMode, this.vendor);
    return () => this.onModeListeners.delete(cb);
  }

  onNextGamepadButton(cb: (buttonIndex: number) => void): () => void {
    this.onRawButtonListeners.add(cb);
    return () => this.onRawButtonListeners.delete(cb);
  }

  setTouchStick(x: number, y: number) {
    this.touchMove.x = Math.max(-1, Math.min(1, x));
    this.touchMove.y = Math.max(-1, Math.min(1, y));
    if (Math.abs(x) > 0.05 || Math.abs(y) > 0.05) {
      this.setMode('touch');
    }
  }

  addTouchLookDelta(dx: number, dy: number) {
    this.touchLookDelta.x += dx;
    this.touchLookDelta.y += dy;
    this.setMode('touch');
  }

  setTouchHold(key: keyof typeof this.touchButtons, down: boolean) {
    this.touchButtons[key] = down;
    if (down) this.setMode('touch');
  }

  triggerTouchAction(action: string) {
    this.touchJustPressed.add(action);
    this.setMode('touch');
  }

  getInputMode(): 'touch' | 'keyboard' | 'controller' {
    return this.inputMode;
  }

  getVendor(): ControllerVendor {
    return this.vendor;
  }

  getControllerStatus(): ControllerStatus {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads
      ? (Array.from(navigator.getGamepads()).filter(Boolean) as Gamepad[])
      : [];
    const pad = pads[0] || null;
    if (!pad) {
      return { connected: false, vendor: 'none', idName: 'No Controller Detected', axes: [0, 0, 0, 0], pressedButtons: [] };
    }
    this.activeGamepad = pad;
    this.vendor = detectVendorFromId(pad.id);
    const pressed: number[] = [];
    pad.buttons.forEach((b, idx) => {
      if (b.pressed || b.value > 0.5) pressed.push(idx);
    });
    return {
      connected: true,
      vendor: this.vendor,
      idName: pad.id,
      axes: Array.from(pad.axes),
      pressedButtons: pressed,
    };
  }

  rumble(settings: ControllerSettings, strong = 0.4, weak = 0.2, durationMs = 140) {
    if (!settings.vibrationEnabled || !this.activeGamepad) return;
    const actuator = (this.activeGamepad as Gamepad & {
      vibrationActuator?: { playEffect?: (type: string, params: Record<string, number>) => Promise<unknown> };
    }).vibrationActuator;
    if (actuator?.playEffect) {
      const scale = settings.vibrationIntensity;
      actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: Math.min(1, weak * scale),
          strongMagnitude: Math.min(1, strong * scale),
        })
        .catch(() => {});
    }
  }

  private applyDeadZone(val: number, dz: number): number {
    if (Math.abs(val) < dz) return 0;
    const sign = Math.sign(val);
    return (sign * (Math.abs(val) - dz)) / (1 - dz);
  }

  poll(settings: ControllerSettings, touchSensitivity: number): UnifiedInputFrame {
    // Poll live gamepad state
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads
      ? (Array.from(navigator.getGamepads()).filter(Boolean) as Gamepad[])
      : [];
    const pad = pads[0] || null;
    if (pad) {
      if (!this.activeGamepad) {
        this.vendor = detectVendorFromId(pad.id);
        this.setMode('controller');
      }
      this.activeGamepad = pad;
    } else if (this.activeGamepad) {
      this.activeGamepad = null;
      this.vendor = 'none';
    }

    const gpJust = new Set<number>();
    const gpHeld = new Set<number>();
    let lx = 0;
    let ly = 0;
    let rx = 0;
    let ry = 0;
    let ltVal = 0;
    let rtVal = 0;

    if (pad) {
      const dz = settings.deadZone;
      lx = this.applyDeadZone(pad.axes[0] || 0, dz) * settings.stickSensitivity;
      ly = -this.applyDeadZone(pad.axes[1] || 0, dz) * settings.stickSensitivity;
      rx = this.applyDeadZone(pad.axes[2] || 0, dz) * settings.cameraSensitivity;
      ry = this.applyDeadZone(pad.axes[3] || 0, dz) * settings.cameraSensitivity * (settings.invertY ? -1 : 1);

      if (Math.abs(lx) > 0.1 || Math.abs(ly) > 0.1 || Math.abs(rx) > 0.1 || Math.abs(ry) > 0.1) {
        this.setMode('controller');
      }

      pad.buttons.forEach((btn, idx) => {
        const down = btn.pressed || btn.value > 0.45;
        if (down) {
          gpHeld.add(idx);
          this.setMode('controller');
          if (!this.prevGamepadButtons[idx]) {
            gpJust.add(idx);
            for (const cb of this.onRawButtonListeners) cb(idx);
          }
        }
        this.prevGamepadButtons[idx] = down;
      });

      ltVal = pad.buttons[settings.mapping.secondary]?.value || 0;
      rtVal = pad.buttons[settings.mapping.primary]?.value || 0;
    }

    const m = settings.mapping;
    const isBtnHeld = (action: GameAction) => gpHeld.has(m[action]);
    const isBtnJust = (action: GameAction) => gpJust.has(m[action]);

    // Keyboard axes
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky -= 1;

    // Touch steer override for vehicles
    let tx = this.touchMove.x;
    if (this.touchButtons.steerLeft) tx -= 1;
    if (this.touchButtons.steerRight) tx += 1;

    const moveX = Math.max(-1, Math.min(1, kx + tx + lx));
    const moveY = Math.max(-1, Math.min(1, ky + this.touchMove.y + ly));

    let kLookX = 0;
    let kLookY = 0;
    if (this.keys.has('KeyQ')) kLookX -= 1.2;
    if (this.keys.has('KeyR')) kLookX += 1.2;

    const lookX = rx * 2.2 + kLookX + this.touchLookDelta.x * 0.18 * touchSensitivity;
    const lookY = ry * 1.6 + kLookY + this.touchLookDelta.y * 0.14 * touchSensitivity;
    this.touchLookDelta.x = 0;
    this.touchLookDelta.y = 0;

    // Stick edge-triggered UI nav
    const stickUp = ly > 0.65;
    const stickDown = ly < -0.65;
    const stickLeft = lx < -0.65;
    const stickRight = lx > 0.65;

    const dpadUpPressed = gpJust.has(12) || (stickUp && !this.prevStickNav.up) || this.keyJustPressed.has('ArrowUp');
    const dpadDownPressed = gpJust.has(13) || (stickDown && !this.prevStickNav.down) || this.keyJustPressed.has('ArrowDown');
    const dpadLeftPressed = gpJust.has(14) || (stickLeft && !this.prevStickNav.left) || this.keyJustPressed.has('ArrowLeft');
    const dpadRightPressed = gpJust.has(15) || (stickRight && !this.prevStickNav.right) || this.keyJustPressed.has('ArrowRight');

    this.prevStickNav = { up: stickUp, down: stickDown, left: stickLeft, right: stickRight };

    const frame: UnifiedInputFrame = {
      moveX,
      moveY,
      lookX,
      lookY,
      accelerate: Math.max(
        this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0,
        this.touchButtons.accel ? 1 : 0,
        this.touchMove.y > 0.15 ? this.touchMove.y : 0,
        rtVal
      ),
      brake: Math.max(
        this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0,
        this.touchButtons.brake ? 1 : 0,
        this.touchMove.y < -0.15 ? -this.touchMove.y : 0,
        ltVal
      ),
      sprint:
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.touchButtons.sprint ||
        isBtnHeld('sprint'),
      jump:
        this.keyJustPressed.has('Space') ||
        this.touchJustPressed.has('jump') ||
        isBtnJust('jump'),
      crouch:
        this.keyJustPressed.has('KeyC') ||
        this.touchJustPressed.has('crouch'),
      handbrake:
        this.keys.has('Space') ||
        this.touchButtons.handbrake ||
        isBtnHeld('jump'),
      interactPressed:
        this.keyJustPressed.has('KeyE') ||
        this.touchJustPressed.has('interact') ||
        isBtnJust('interact'),
      exitVehiclePressed:
        this.keyJustPressed.has('KeyF') ||
        this.touchJustPressed.has('exitVehicle') ||
        isBtnJust('exitVehicle'),
      secondaryPressed:
        this.keyJustPressed.has('KeyL') ||
        this.touchJustPressed.has('headlights') ||
        isBtnJust('secondary'),
      primaryPressed:
        this.keyJustPressed.has('KeyG') ||
        this.touchJustPressed.has('siren') ||
        isBtnJust('primary'),
      prevEquipPressed:
        this.keyJustPressed.has('BracketLeft') ||
        isBtnJust('prevEquip'),
      nextEquipPressed:
        this.keyJustPressed.has('BracketRight') ||
        isBtnJust('nextEquip'),
      openMapPressed:
        this.keyJustPressed.has('KeyM') ||
        this.touchJustPressed.has('map') ||
        isBtnJust('openMap'),
      pausePressed:
        this.keyJustPressed.has('Escape') ||
        this.touchJustPressed.has('pause') ||
        isBtnJust('pause'),
      cameraResetPressed:
        this.keyJustPressed.has('KeyV') ||
        this.touchJustPressed.has('camera') ||
        isBtnJust('cameraReset') ||
        (gpJust.has(m.back)),
      hornPressed:
        this.keyJustPressed.has('KeyH') ||
        this.touchJustPressed.has('horn') ||
        gpJust.has(12),
      dpadUpPressed,
      dpadDownPressed,
      dpadLeftPressed,
      dpadRightPressed,
      confirmPressed:
        this.keyJustPressed.has('Enter') ||
        isBtnJust('jump'),
      backPressed:
        this.keyJustPressed.has('Escape') ||
        isBtnJust('back'),
      fightPressed:
        this.keyJustPressed.has('KeyK') ||
        this.keyJustPressed.has('KeyJ') ||
        this.touchJustPressed.has('fight') ||
        isBtnJust('primary'),
      switchCharPressed:
        this.keyJustPressed.has('Tab') ||
        this.touchJustPressed.has('switchChar'),
      reloadPressed:
        this.keyJustPressed.has('KeyX') ||
        this.touchJustPressed.has('reload'),
      aimHeld:
        this.mouseRightDown ||
        this.touchButtons.aim ||
        ltVal > 0.35,
      flyUp:
        this.keys.has('Space') ||
        this.touchButtons.flyUp ||
        isBtnHeld('jump'),
      flyDown:
        this.keys.has('KeyC') ||
        this.touchButtons.flyDown,
    };

    this.keyJustPressed.clear();
    this.touchJustPressed.clear();
    return frame;
  }

  dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('keyup', this.handleKeyUp);
      window.removeEventListener('pointerdown', this.handlePointerDown);
      window.removeEventListener('pointerup', this.handlePointerUp);
      window.removeEventListener('gamepadconnected', this.handleGamepadConnected);
      window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    }
  }
}

export const inputManager = new InputManager();
