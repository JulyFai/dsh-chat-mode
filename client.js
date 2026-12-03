/**
 * Chat mode for the sidebar.
 *
 * Three surfaces:
 *  - `sidebar.session.action` HOC: 新对话 (tool-free `chat` preset) beside the
 *    shell's 新会话, plus a compact 网页对话 icon.
 *  - `sidebar.right.pane.tab` type `chat-web`: the DeepSeek website in a leased
 *    Electron webview, so the site's own login can be captured and re-injected
 *    (the official Browser tab uses an in-memory partition and forgets it).
 *  - Fallback: without the desktop bridge the 网页对话 button opens the ordinary
 *    Browser tab, or a browser tab in the web profile.
 */
window.__ModuleLoader__.load({
  id: 'dsh-chat-mode',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const SLOT = 'sidebar.session.action'
    const TAB_SLOT = 'sidebar.right.pane.tab'
    const TAB_KIND = 'chat-web'
    const TAB_ID = 'dsh-chat-mode#web-chat'
    const CHAT_PRESET = 'chat'
    const WEB_CHAT_URL = 'https://chat.deepseek.com'
    const SESSION_KEY = 'dsh-chat-mode.web-session.v1'
    const ACCOUNT = 'dsh-chat-mode:web-chat'
    /**
     * The website refuses embedded environments ("使用环境异常"). This is an
     * experiment: present the guest as an ordinary desktop Chrome. It does not
     * bypass any login step, and DeepSeek may still detect the embedding.
     */
    const DESKTOP_CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      + ' (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

    /** Matches the shell's own New Session button in the expanded sidebar. */
    const buttonStyle = {
      flex: '1 1 0',
      minWidth: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      height: 38,
      padding: '8px 10px',
      boxSizing: 'border-box',
      border: '0.5px solid var(--dsw-alias-border-l3)',
      borderRadius: 'var(--dsw-radius-md, 8px)',
      background: 'var(--dsw-alias-button-elevated-fill, transparent)',
      color: 'var(--dsw-alias-label-primary, inherit)',
      fontSize: 14,
      fontWeight: 500,
      lineHeight: '22px',
      fontFamily: 'inherit',
      cursor: 'pointer',
      overflow: 'hidden',
      whiteSpace: 'nowrap',
    }

    const iconButtonStyle = {
      flex: 'none',
      width: 38,
      height: 38,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 0,
      boxSizing: 'border-box',
      border: '0.5px solid var(--dsw-alias-border-l3)',
      borderRadius: 'var(--dsw-radius-md, 8px)',
      background: 'var(--dsw-alias-button-elevated-fill, transparent)',
      color: 'var(--dsw-alias-label-primary, inherit)',
      cursor: 'pointer',
    }

    const labelStyle = { overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }

    /** A speech bubble, drawn inline so the client needs no icon package. */
    function ChatIcon() {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': true, style: { flex: 'none' },
      }, h('path', {
        d: 'M3 2.75h10A1.25 1.25 0 0 1 14.25 4v6A1.25 1.25 0 0 1 13 11.25H7.2L4 13.9v-2.65H3A1.25 1.25 0 0 1 1.75 10V4A1.25 1.25 0 0 1 3 2.75Z',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinejoin: 'round',
      }))
    }

    /** A globe, for the website-chat entry. */
    function GlobeIcon(size) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': true, style: { flex: 'none' },
      },
      h('circle', { cx: 8, cy: 8, r: 5.75, fill: 'none', stroke: 'currentColor', strokeWidth: 1.3 }),
      h('path', { d: 'M2.4 8h11.2M8 2.3c1.6 1.7 2.4 3.6 2.4 5.7S9.6 12 8 13.7C6.4 12 5.6 10.1 5.6 8S6.4 4 8 2.3Z', fill: 'none', stroke: 'currentColor', strokeWidth: 1.1 }))
    }

    /** The desktop guest bridge, when this page runs inside the Electron app. */
    function desktopBridge() {
      const carrier = globalThis.dshDesktop
      return carrier !== undefined && carrier !== null && carrier.protocolVersion === 1
        ? carrier.browser
        : undefined
    }

    function readStoredSession() {
      try {
        const raw = window.localStorage.getItem(SESSION_KEY)
        if (typeof raw !== 'string' || raw === '') return null
        const parsed = JSON.parse(raw)
        return parsed !== null && typeof parsed === 'object' && typeof parsed.t === 'string' ? parsed : null
      } catch { return null }
    }

    function writeStoredSession(value) {
      try { window.localStorage.setItem(SESSION_KEY, JSON.stringify(value)) } catch { /* storage full or denied */ }
    }

    const READ_SCRIPT = "(()=>{try{const s=localStorage;return JSON.stringify({t:s.getItem('userToken'),"
      + "u:s.getItem('__appKit_userInfo'),d:s.getItem('deepseek-device-id:chat')})}catch(e){return ''}})()"

    function injectScript(session) {
      const q = (v) => JSON.stringify(v)
      return "(()=>{try{const L=localStorage;L.setItem('userToken'," + q(session.t) + ");"
        + "L.setItem('__appKit_userInfo'," + q(session.u) + ");"
        + "L.setItem('deepseek-device-id:chat'," + q(session.d) + ");return true}catch(e){return false}})()"
    }

    /** Tab body: a leased webview for chat.deepseek.com with login persistence. */
    function WebChatBody() {
      const hostRef = React.useRef(null)
      const [status, setStatus] = React.useState('opening')
      React.useEffect(() => {
        const host = hostRef.current
        if (host === null) return undefined
        const bridge = desktopBridge()
        if (bridge === undefined) { setStatus('no-bridge'); return undefined }
        let disposed = false
        let element = null
        let lease = null
        let injected = false
        const teardown = () => {
          if (element !== null && element.parentNode !== null) element.parentNode.removeChild(element)
          element = null
          if (lease !== null) { try { void bridge.release(lease) } catch { /* already gone */ } lease = null }
        }
        void (async () => {
          try {
            const reservation = await bridge.acquire(ACCOUNT)
            if (disposed) { void bridge.release(reservation.lease); return }
            lease = reservation.lease
            const view = document.createElement('webview')
            element = view
            view.setAttribute('name', reservation.lease)
            view.setAttribute('partition', reservation.partition)
            view.setAttribute('allowpopups', '')
            view.setAttribute('useragent', DESKTOP_CHROME_UA)
            view.setAttribute('src', 'about:blank#' + reservation.lease)
            view.style.cssText = 'display:flex;width:100%;height:100%;flex:1;border:0'
            view.addEventListener('dom-ready', () => {
              if (disposed || element !== view) return
              void view.loadURL(WEB_CHAT_URL).catch(() => { if (!disposed) setStatus('failed') })
            })
            view.addEventListener('did-stop-loading', () => {
              if (disposed || element !== view) return
              setStatus('ready')
              void (async () => {
                try {
                  const raw = await view.executeJavaScript(READ_SCRIPT)
                  if (typeof raw !== 'string' || raw === '') return
                  const live = JSON.parse(raw)
                  if (live !== null && typeof live.t === 'string' && live.t !== ''
                    && typeof live.u === 'string' && typeof live.d === 'string') {
                    writeStoredSession(live)
                    return
                  }
                  const stored = readStoredSession()
                  if (stored === null || injected) return
                  injected = true
                  const applied = await view.executeJavaScript(injectScript(stored))
                  if (applied === true) view.reload()
                } catch { /* keep the page as it is */ }
              })()
            })
            view.addEventListener('did-fail-load', () => { if (!disposed) setStatus('failed') })
            view.addEventListener('destroyed', teardown)
            host.appendChild(view)
          } catch {
            if (!disposed) setStatus('failed')
          }
        })()
        return () => { disposed = true; teardown() }
      }, [])

      const hint = status === 'ready' ? null
        : status === 'no-bridge' ? '网页对话只在桌面端可用。'
          : status === 'failed' ? '加载失败，可用系统浏览器打开 chat.deepseek.com。'
            : '正在打开 chat.deepseek.com…'
      return h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, height: '100%' } },
        h('div', { ref: hostRef, style: { display: 'flex', flex: 1, minHeight: 0 } }),
        hint === null ? null : h('div', {
          style: { padding: '6px 12px', fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' },
        }, hint))
    }

    /** Build the new-session row layer; `start` opens a chat-mode task, `openWeb` the website. */
    function createEntry(start, openWeb) {
      return function NewChatEntry(props) {
        const wide = props.wide ?? props.owner?.wide ?? false
        const children = props.children ?? null
        // The rail has room for icons only: keep the shell's control and our globe.
        if (!wide) {
          return h(React.Fragment, null, children, h('button', {
            type: 'button',
            style: { ...iconButtonStyle, width: 32, height: 32 },
            'aria-label': '网页对话',
            title: '网页对话：DeepSeek 官网（独立登录，不进入 Agent 上下文）',
            onClick: (event) => { event.preventDefault(); openWeb() },
          }, GlobeIcon(16)))
        }
        return h(React.Fragment, null,
          h('button', {
            type: 'button',
            className: 'dsh-chat-mode-new-chat',
            style: buttonStyle,
            'aria-label': '新对话',
            title: '新对话：纯聊天，不加载工具',
            onClick: (event) => { event.preventDefault(); start() },
          },
          h(ChatIcon),
          h('span', { style: labelStyle }, '新对话')),
          children,
          h('button', {
            type: 'button',
            className: 'dsh-chat-mode-web-chat',
            style: iconButtonStyle,
            'aria-label': '网页对话',
            title: '网页对话：DeepSeek 官网（独立登录，不进入 Agent 上下文）',
            onClick: (event) => { event.preventDefault(); openWeb() },
          }, GlobeIcon(15)))
      }
    }

    return {
      inject: ['slots', 'uiWorkspace'],
      apply(ctx) {
        const start = () => {
          const workspace = ctx.uiWorkspace
          if (workspace === undefined || typeof workspace.startSession !== 'function') return
          workspace.startSession(undefined, { agentPreset: CHAT_PRESET })
        }

        // Prefer the leased webview tab (keeps the website login); fall back to
        // the ordinary Browser tab when the desktop bridge is missing.
        let tabReady = false
        const openFallback = () => {
          const right = ctx.get?.('sidebarRight') ?? ctx.sidebarRight
          if (right !== undefined && typeof right.openTab === 'function') {
            right.openTab('browser', { params: { url: WEB_CHAT_URL } })
            return
          }
          window.open(WEB_CHAT_URL, '_blank', 'noopener')
        }
        const openWeb = () => {
          if (!tabReady) { openFallback(); return }
          try {
            const right = ctx.sidebarRight
            right.openTab(TAB_KIND, { revealIfOpened: true })
          } catch { openFallback() }
        }

        const mountTab = () => {
          try {
            ctx.effect(() => ctx.sidebarRightTabs.register({
              id: TAB_ID,
              kind: TAB_KIND,
              multiple: false,
              keepMounted: true,
              title: () => '网页对话',
            }), 'chat-mode: website tab type')
            ctx.slots.register({ name: TAB_SLOT, key: TAB_ID }, WebChatBody)
            tabReady = true
          } catch {
            tabReady = false
          }
        }
        if (typeof ctx.inject === 'function') ctx.inject(['sidebarRight', 'sidebarRightTabs'], mountTab)
        else mountTab()

        const entry = createEntry(start, openWeb)
        ctx.slots.inject(SLOT, () => {
          try {
            return ctx.slots.register({ name: SLOT, id: 'new-chat', order: 20 }, entry)
          } catch {
            return ctx.slots.register({ name: SLOT, order: 20 }, entry)
          }
        })
      },
    }
  },
})
