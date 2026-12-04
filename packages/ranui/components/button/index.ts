import { currentDevice } from 'ranuts/utils';
import buttonCss from './index.less?inline';
import { Div, Slot, createRef, EventManager, View } from '@/utils/builder';
import { RanElement } from '@/utils/ssr';
import { isDisabled } from '@/utils/dom';
import { defineSSR, getSSRConstructor } from '@/utils/ssr-registry';
import { ensureShadowRoot, hydrateShadowTree, shadowPart, syncSheetAttribute } from '@/utils/component';
import { isActivationKey } from '@/utils/a11y';
// Do not static-import `ranui/icon` here — that pulls the icon module into the
// button consumer bundle and blows the packed-size budget. SSR hosts that need
// icons in DSD must import `ranui/icon` (and usually `ranui/icons`) themselves
// so `getSSRConstructor('r-icon')` resolves. Browser path: dynamic import below.

/** Load `r-icon` as a separate chunk when this button needs a glyph. */
const ensureIconDefined = (): void => {
  if (typeof document === 'undefined') return;
  if (typeof customElements !== 'undefined' && customElements.get('r-icon')) return;
  void import('@/components/icon/index');
};

export class Button extends RanElement {
  _btn!: HTMLDivElement;
  _btnContent!: HTMLDivElement;
  _iconElement?: HTMLElement;
  _slot!: HTMLSlotElement;
  _shadowDom!: ShadowRoot;
  _events = new EventManager();
  debounceTimeId?: ReturnType<typeof setTimeout>;

  static get observedAttributes(): string[] {
    return ['disabled', 'icon', 'effect', 'iconSize', 'type', 'aria-label', 'sheet', 'surface'];
  }

  constructor() {
    super();
    this._shadowDom = ensureShadowRoot(this, buttonCss);
    // Keep Declarative Shadow DOM when present (home invite submit first paint).
    hydrateShadowTree(this._shadowDom, buttonCss, {
      bind: (painted) => this._bindPaintedTree(painted as HTMLElement),
      build: () => {
        const btnContentRef = createRef<HTMLDivElement>();
        const slotRef = createRef<HTMLSlotElement>();
        const btn = Div()
          .class('ran-btn')
          .attr('part', 'button')
          .role('button')
          .tabIndex(0)
          .children(
            Div()
              .class('ran-btn-content')
              .ref(btnContentRef)
              .attr('part', 'content')
              .children(Slot().ref(slotRef).class('slot')),
          )
          .build();
        this._btn = btn;
        this._btnContent = shadowPart(btnContentRef, 'content');
        this._slot = shadowPart(slotRef, 'slot');
        return btn;
      },
    });
  }

  private _bindPaintedTree(btn: HTMLElement): boolean {
    const part = btn.getAttribute('part') || '';
    const cls = typeof btn.className === 'string' ? btn.className : '';
    if (!part.includes('button') && !cls.includes('ran-btn')) return false;
    const content = btn.children.item(0) as HTMLDivElement | null;
    if (!content) return false;
    // DSD may include `<r-icon>` before the slot when `icon` was SSR'd.
    let slot: HTMLSlotElement | null = null;
    let icon: HTMLElement | undefined;
    for (const child of Array.from(content.children)) {
      const tag = child.tagName.toLowerCase();
      if (tag === 'slot') slot = child as HTMLSlotElement;
      else if (tag === 'r-icon') icon = child as HTMLElement;
    }
    if (!slot) return false;
    this._btn = btn as HTMLDivElement;
    this._btnContent = content;
    this._slot = slot;
    this._iconElement = icon;
    return true;
  }

  // ── Properties ─────────────────────────────────────────────────────────────

  get sheet(): string {
    return this.getAttribute('sheet') || '';
  }
  set sheet(value: string) {
    this.setAttribute('sheet', value || '');
    this.handlerExternalCss();
  }

  /**
   * Surface language for this control (`glass` | `solid`). Paint is CSS-only via
   * `:host([surface=...])`; this reflects the attribute for the public contract.
   */
  get surface(): string {
    return this.getAttribute('surface') || '';
  }
  set surface(value: string) {
    if (!value) this.removeAttribute('surface');
    else this.setAttribute('surface', value);
  }

  /** Blocks clicks and keyboard activation and removes the button from the tab order. Off by default; `disabled="false"` counts as enabled. */
  get disabled(): boolean | string {
    return isDisabled(this);
  }
  set disabled(value: boolean | string | undefined | null) {
    if (!value || value === 'false') {
      this.removeAttribute('disabled');
      this.removeAttribute('aria-disabled');
    } else {
      this.setAttribute('disabled', '');
      this.setAttribute('aria-disabled', 'true');
    }
  }

  /** Icon size passed to the inner `<r-icon>`. Defaults to about 1.15× the button's font size; set it only when the icon needs a fixed size. */
  get iconSize(): string {
    return this.getAttribute('iconSize') || '';
  }
  set iconSize(value: string | undefined | null) {
    if (!value || value === 'false') {
      this.removeAttribute('iconSize');
    } else {
      this.setAttribute('iconSize', value);
      this.setIcon();
    }
  }

  /** Name of an `<r-icon>` drawn before the label, for example `'search'`. No icon when empty. */
  get icon(): string {
    return this.getAttribute('icon') || '';
  }
  set icon(value: string | null) {
    if (!value || value === 'false') {
      this.removeAttribute('icon');
    } else {
      this.setAttribute('icon', value);
      this.setIcon();
    }
  }

  /**
   * Whether the click ripple is drawn. On by default; opt out with `effect="false"`.
   *
   * The opt-out is the literal value `false`, not the presence of the attribute, because
   * the default is *on*. Gating the CSS on a bare `[effect]` inverted every path except
   * the one the docs happened to show: `effect="true"` turned the ripple off, and the
   * property was backwards as well (`el.effect = false` removed the attribute, which
   * re-enabled it). Frameworks reach the element through the property, not the attribute
   * (React always, Vue for any key that exists on the element), so they all hit that path.
   *
   * The getter mirrors the selector in `index.less` exactly: anything other than the
   * string `false` means the ripple is on.
   */
  get effect(): boolean {
    return this.getAttribute('effect') !== 'false';
  }
  set effect(value: boolean | string | null | undefined) {
    if (!value || value === 'false') this.setAttribute('effect', 'false');
    else this.removeAttribute('effect');
  }

  /** Visual variant: `''` (default) | `'primary'` (monochrome) | `'warning'` | `'text'`. Drives the `:host([type=...])` styles. */
  get type(): string {
    return this.getAttribute('type') || '';
  }
  set type(value: string | null) {
    if (!value) {
      this.removeAttribute('type');
    } else {
      this.setAttribute('type', value);
    }
  }

  // ── Methods ────────────────────────────────────────────────────────────────

  /** Focus the enabled keyboard surface, including when an overlay restores its trigger. */
  focus(options?: FocusOptions): void {
    if (!isDisabled(this)) this._btn.focus(options);
  }

  /** Match native disabled buttons for programmatic activation as well as user input. */
  click(): void {
    if (!isDisabled(this)) super.click();
  }

  private _guardDisabledClick = (event: Event): void => {
    if (!isDisabled(this)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  /**
   * @description: 设置 button 的 icon
   */
  setIcon = (): void => {
    if (!this._slot || !this._btnContent) return;
    const iconName = this.icon;
    if (!iconName) {
      if (this._iconElement) {
        this._iconElement.remove();
        this._iconElement = undefined;
      }
      return;
    }

    ensureIconDefined();

    if (this._iconElement) {
      this._iconElement.setAttribute('name', iconName);
    } else {
      // Prefer a real Icon instance under SSR so its shadow (+ SVG) serializes.
      let icon = this._shadowDom.querySelector?.<HTMLElement>('r-icon') ?? undefined;
      if (!icon) {
        const IconCtor = getSSRConstructor('r-icon');
        if (typeof document === 'undefined' && IconCtor) {
          icon = new IconCtor() as HTMLElement;
          icon.setAttribute('color', 'currentColor');
          icon.setAttribute('class', 'icon');
        } else {
          icon = View('r-icon').attr('color', 'currentColor').class('icon').build() as HTMLElement;
        }
        // insertAdjacentElement is browser-only; the SSR mock uses insertBefore.
        if (typeof this._slot.insertAdjacentElement === 'function') {
          this._slot.insertAdjacentElement('beforebegin', icon);
        } else {
          this._btnContent.insertBefore(icon, this._slot);
        }
      }
      this._iconElement = icon;
      this._iconElement.setAttribute('name', iconName);
    }

    // Size relative to the button's own font-size, not the slotted content's
    // rendered box: a text line's own bounding height already sits close to
    // font-size, so subtracting further (the old `size - 5`) shrank the icon
    // well below the text it sits beside — and gave an inconsistent result
    // depending on what happened to be slotted. ~1.15x reads as visually
    // balanced next to the label (Vercel's Geist button icons use the same
    // ratio: 16px icon / 14px text) and works the same for icon-only buttons.
    // Under SSR there is no getComputedStyle — fall back to the default 14px.
    const fontSize =
      typeof getComputedStyle === 'function' && this._btnContent
        ? Number.parseFloat(getComputedStyle(this._btnContent).fontSize) || 14
        : 14;
    const finalSize = this.iconSize || `${Math.round(fontSize * 1.15)}`;
    this._iconElement.setAttribute('size', String(finalSize));

    // SSR setAttribute does not run the icon's attributeChangedCallback — paint now.
    const nested = this._iconElement as HTMLElement & { _preSerialize?: () => void; setIcon?: () => void };
    if (typeof document === 'undefined') {
      if (typeof nested._preSerialize === 'function') {
        nested._preSerialize();
      } else {
        nested.setIcon?.();
      }
    }
  };

  /**
   * Paint `icon` into Declarative Shadow DOM. SSR `setAttribute` skips
   * `attributeChangedCallback` / `connectedCallback`, so without this the glyph
   * is missing until the client upgrades and lazy-loads the SVG (refresh flash).
   */
  _preSerialize(): void {
    this.setIcon();
    this.syncA11yState();
    this.syncAriaLabel();
  }

  mousedown = (event: MouseEvent): void => {
    if (currentDevice() !== 'pc') return;
    if (!this.disabled) {
      this.debounceMouseEvent();
      const { left, top } = this.getBoundingClientRect();
      this._btn.style.setProperty('--ran-x', `${event.clientX - left}px`);
      this._btn.style.setProperty('--ran-y', `${event.clientY - top}px`);
    }
  };

  mouseup = (): void => {
    if (currentDevice() !== 'pc') return;
    if (this.debounceTimeId) return;
    this.debounceTimeId = setTimeout(() => {
      this._btn.style.removeProperty('--ran-x');
      this._btn.style.removeProperty('--ran-y');
      this.debounceMouseEvent();
    }, 600);
  };

  keydown = (event: KeyboardEvent): void => {
    if (isDisabled(this)) return;
    if (isActivationKey(event)) {
      event.preventDefault();
      this.click();
    }
  };

  debounceMouseEvent = (): void => {
    if (this.debounceTimeId) {
      clearTimeout(this.debounceTimeId);
      this.debounceTimeId = undefined;
    }
  };

  handlerExternalCss = (): void => {
    syncSheetAttribute(this, this._shadowDom, 'sheet', null, this.sheet);
  };

  syncA11yState = (): void => {
    const disabled = isDisabled(this);
    this._btn.setAttribute('aria-disabled', disabled ? 'true' : 'false');
    this._btn.tabIndex = disabled ? -1 : 0;
    if (disabled) {
      this.setAttribute('aria-disabled', 'true');
      this._btnContent.setAttribute('disabled', 'true');
    } else {
      this.removeAttribute('aria-disabled');
      this._btnContent.removeAttribute('disabled');
    }
  };

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  connectedCallback(): void {
    this.handlerExternalCss();
    this.setIcon();
    this.syncA11yState();
    this.syncAriaLabel();
    this._events
      .on(this, 'click', this._guardDisabledClick, { capture: true })
      .on(this._btn, 'mousedown', this.mousedown)
      .on(this._btn, 'mouseup', this.mouseup)
      .on(this._btn, 'keydown', this.keydown);
  }

  /**
   * @description: FIX: 修正拼写错误 disconnectCallback -> disconnectedCallback
   * 确保组件销毁时正确移除事件监听，彻底杜绝内存泄漏。
   */
  disconnectedCallback(): void {
    this.debounceMouseEvent();
    this._events.abort();
  }

  /**
   * Copies the host's `aria-label` onto the element that actually carries the button role.
   *
   * The role lives on a div inside the shadow root, and an accessible name is normally
   * taken from the slotted content — which for an icon-only button is an `<r-icon>` with no
   * text. Without this there is no way to name such a button from outside, and DESIGN.md
   * requires every icon-only control to have one.
   */
  syncAriaLabel = (): void => {
    const label = this.getAttribute('aria-label');
    if (label === null) this._btn.removeAttribute('aria-label');
    else this._btn.setAttribute('aria-label', label);
  };

  attributeChangedCallback(name: string, oldValue: string, newValue: string): void {
    if (oldValue === newValue) return;

    if (name === 'disabled' && this._btnContent) this.syncA11yState();
    if (name === 'aria-label') this.syncAriaLabel();
    if (name === 'icon' || name === 'iconSize') this.setIcon();
    if (name === 'sheet') this.handlerExternalCss();
  }
}

defineSSR('r-button', Button as unknown as new () => HTMLElement);
export default Button;
