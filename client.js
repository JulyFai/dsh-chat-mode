/**
 * Sidebar New Session row, split in two.
 *
 * `sidebar.session.action` is the sidebar's HOC layer around the New Session
 * row's content: the shell hands the original Tooltip + button as `children`.
 * Returning `[our button, children]` puts two equal-width buttons in the same
 * flex row, so 新对话 sits to the left of the untouched 新会话.
 *
 * 新对话 starts a blank task composed with the `chat` agent preset declared by
 * this same bundle: no tools, so simple questions are one model call instead of
 * a tool loop. The collapsed rail keeps the original single icon button — two
 * buttons do not fit there.
 */
window.__ModuleLoader__.load({
  id: 'dsh-chat-mode',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const SLOT = 'sidebar.session.action'
    const FOOTER_SLOT = 'sidebar.footer.action'
    const CHAT_PRESET = 'chat'
    const WEB_CHAT_URL = 'https://chat.deepseek.com'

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

    /**
     * Sidebar foot entry: open the DeepSeek website chat in the right sidebar.
     * The right-sidebar Browser tab keeps its own login, so this never touches
     * the API routes or the agent's context.
     */
    function createWebChatAction(open) {
      const rowStyle = {
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        height: 32, padding: '0 10px', boxSizing: 'border-box',
        border: 'none', background: 'transparent', color: 'inherit',
        fontSize: 13, fontWeight: 500, fontFamily: 'inherit', cursor: 'pointer',
        borderRadius: 'var(--dsw-radius-md, 8px)', whiteSpace: 'nowrap', overflow: 'hidden',
      }
      const iconStyle = {
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: 36, height: 32, padding: 0, boxSizing: 'border-box',
        border: 'none', background: 'transparent', color: 'inherit',
        cursor: 'pointer', borderRadius: 'var(--dsw-radius-md, 8px)',
      }
      return function WebChatAction(props) {
        const wide = props.wide ?? props.owner?.wide ?? false
        return h('button', {
          type: 'button',
          className: 'dsh-chat-mode-web-chat',
          style: wide ? rowStyle : iconStyle,
          'aria-label': '网页对话',
          title: '网页对话：在右侧栏打开 DeepSeek 官网（独立登录，不进入 Agent 上下文）',
          onClick: (event) => { event.preventDefault(); open() },
        },
        GlobeIcon(wide ? 14 : 16),
        wide ? h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, '网页对话') : null)
      }
    }

    /** Build the layer; `start` opens a chat-mode task. */
    function createEntry(start) {
      return function NewChatEntry(props) {
        const wide = props.wide ?? props.owner?.wide ?? false
        const children = props.children ?? null
        // The rail has room for one icon only: leave the shell's control alone.
        if (!wide) return children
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
          children)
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
        const entry = createEntry(start)
        const openWebChat = () => {
          const right = ctx.get?.('sidebarRight') ?? ctx.sidebarRight
          if (right !== undefined && typeof right.openTab === 'function') {
            right.openTab('browser', { params: { url: WEB_CHAT_URL } })
            return
          }
          // Web profile without the sidebar Browser package: fall back to a tab.
          window.open(WEB_CHAT_URL, '_blank', 'noopener')
        }
        ctx.slots.inject(SLOT, () => {
          try {
            return ctx.slots.register({ name: SLOT, id: 'new-chat', order: 20 }, entry)
          } catch {
            return ctx.slots.register({ name: SLOT, order: 20 }, entry)
          }
        })
        // The right sidebar is optional: without it the entry still exists
        // (window.open fallback) instead of holding the whole plugin back.
        const mountFooter = () => ctx.slots.inject(FOOTER_SLOT, () => ctx.slots.register({
          name: FOOTER_SLOT, id: 'web-chat', order: 10,
        }, createWebChatAction(openWebChat)))
        if (typeof ctx.inject === 'function') ctx.inject(['sidebarRight'], mountFooter)
        else mountFooter()
      },
    }
  },
})
