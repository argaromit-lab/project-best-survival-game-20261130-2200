export class KeeperInput {
  constructor(canvas, renderer, controls) {
    this.canvas = canvas; this.renderer = renderer; this.controls = controls; this.keys = new Set(); this.pressed = new Set(); this.pending = {}; this.mouseDown = false;
    window.addEventListener('keydown', event => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code) && event.code !== 'Tab') event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
      if (!event.repeat && event.code === 'Escape') controls.pause();
      if (!event.repeat && event.code === 'KeyB') controls.build();
      if (!event.repeat && event.code === 'KeyH') controls.guide();
      if (!event.repeat && event.code === 'KeyM') controls.map();
      if (!event.repeat && event.code === 'KeyU') controls.minimalHud();
      if (!event.repeat && event.code === 'Enter' && controls.isTitle()) controls.start();
    });
    window.addEventListener('keyup', event => this.keys.delete(event.code));
    canvas.addEventListener('pointermove', event => { renderer.pointer = { x: event.clientX, y: event.clientY, visible: true }; });
    canvas.addEventListener('pointerleave', () => { renderer.pointer.visible = false; });
    canvas.addEventListener('pointerdown', event => {
      canvas.focus({ preventScroll: true });
      renderer.pointer = { x: event.clientX, y: event.clientY, visible: true };
      if (event.button === 0) {
        if (controls.isBuilding()) this.pending.place = renderer.screenToWorld(event.clientX, event.clientY);
        else { this.mouseDown = true; this.pressed.add('MouseWork'); }
      }
      if (event.button === 2) this.pending[controls.isBuilding() ? 'cancel' : 'flare'] = true;
    });
    window.addEventListener('pointerup', event => { if (event.button === 0 || (event.buttons & 1) === 0) this.mouseDown = false; });
    window.addEventListener('pointercancel', () => { this.mouseDown = false; });
    canvas.addEventListener('contextmenu', event => event.preventDefault());
    window.addEventListener('blur', () => { this.clear(); controls.focusLost(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.clear(); controls.focusLost(); } });
  }
  action(name, value = true) { this.pending[name] = value; }
  clear() { this.keys.clear(); this.pressed.clear(); this.pending = {}; this.mouseDown = false; }
  consume() {
    const held = code => this.keys.has(code), pressed = code => this.pressed.has(code);
    let selectBuild;
    for (let i = 1; i <= 4; i++) if (pressed(`Digit${i}`)) selectBuild = i - 1;
    const intent = {
      moveX: Number(held('KeyD') || held('ArrowRight')) - Number(held('KeyA') || held('ArrowLeft')),
      moveY: Number(held('KeyS') || held('ArrowDown')) - Number(held('KeyW') || held('ArrowUp')),
      sprint: held('ShiftLeft') || held('ShiftRight'), dash: pressed('Space'),
      work: held('KeyE') || this.mouseDown, workPressed: pressed('KeyE') || pressed('MouseWork'),
      eat: pressed('KeyF'), cook: pressed('KeyC'), refill: pressed('KeyR'), flare: pressed('KeyQ') && !this.controls.isBuilding(), cancel: pressed('KeyQ') && this.controls.isBuilding(), selectBuild,
      ...this.pending,
    };
    this.pressed.clear(); this.pending = {}; return intent;
  }
}
