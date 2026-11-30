// Blacktide — keyboard and mouse. One clear job: turn raw input into the
// intents the game loop reads. Player one sails with WASD, player two (duel)
// with the arrow keys; the mouse aims the cannons.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, inside: false };
    this.pressed = new Set();   // keys pressed since the last consume
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
      this.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    canvas.addEventListener('mousedown', (e) => { if (e.button === 0) this.mouse.down = true; });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(code) { return this.keys.has(code); }

  wasPressed(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  }

  // Take one pressed key out of the set, if it is there. Menu code uses
  // this so a key it only peeks at in one state is not eaten in another.
  consume(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  }

  peek(code) { return this.pressed.has(code); }

  // Player one: W/S trim the sails, A/D work the rudder.
  p1() {
    return {
      sail: (this.down('KeyW') || this.down('ArrowUp') ? 1 : 0) - (this.down('KeyS') ? 0.6 : 0),
      rudder: (this.down('KeyD') ? 1 : 0) - (this.down('KeyA') ? 1 : 0),
      fire: this.down('Space') || this.down('KeyF') || this.mouse.down,
    };
  }

  // Player two (duel mode): arrows steer, Enter or right Shift fires.
  p2() {
    return {
      sail: (this.down('ArrowUp') ? 1 : 0) - (this.down('ArrowDown') ? 0.6 : 0),
      rudder: (this.down('ArrowRight') ? 1 : 0) - (this.down('ArrowLeft') ? 1 : 0),
      fire: this.down('Enter') || this.down('ShiftRight'),
    };
  }
}
