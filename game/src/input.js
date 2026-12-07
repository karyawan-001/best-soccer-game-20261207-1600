// input.js: one place that knows about the keyboard and the mouse.
// The game asks this object what the player is doing; it never touches
// the DOM event stream directly, which keeps the match logic testable.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set(); // keys held right now, by event.code
    this.pressed = new Set(); // keys tapped since the last frame was read
    this.mouse = { x: 0, y: 0, inside: false };
    this.mouseDown = false;
    this.mouseClicked = false; // left button tapped since last read
    this.rightClicked = false; // right button tapped since last read
    this.wheel = 0;
    this.attach();
  }

  attach() {
    window.addEventListener('keydown', (event) => {
      // Arrows and space would scroll the page; the game owns them.
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        this.down.add(event.code);
        this.pressed.add(event.code);
      }
    });
    window.addEventListener('keyup', (event) => {
      this.down.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.down.clear();
    });
    this.canvas.addEventListener('mousemove', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * this.canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * this.canvas.height;
      this.mouse.inside = true;
    });
    this.canvas.addEventListener('mouseleave', () => {
      this.mouse.inside = false;
    });
    this.canvas.addEventListener('mousedown', (event) => {
      event.preventDefault();
      this.mouseDown = true;
      if (event.button === 0) this.mouseClicked = true;
      if (event.button === 2) this.rightClicked = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
    this.canvas.addEventListener('contextmenu', (event) => {
      event.preventDefault(); // right click is a shot, not a menu
    });
  }

  // Held down this frame?
  held(...codes) {
    return codes.some((code) => this.down.has(code));
  }

  // Tapped since the last endFrame()? True once per physical press.
  tapped(...codes) {
    return codes.some((code) => this.pressed.has(code));
  }

  // The direction the player is pushing: WASD or the arrow keys.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.held('KeyA', 'ArrowLeft')) x -= 1;
    if (this.held('KeyD', 'ArrowRight')) x += 1;
    if (this.held('KeyW', 'ArrowUp')) y -= 1;
    if (this.held('KeyS', 'ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  sprinting() {
    return this.held('ShiftLeft', 'ShiftRight');
  }

  // Call once per frame, after the match has read the input, so a tap is
  // never counted twice and a held key never reads as a fresh tap.
  endFrame() {
    this.pressed.clear();
    this.mouseClicked = false;
    this.rightClicked = false;
    this.wheel = 0;
  }
}
