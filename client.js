/**
 * Chat mode for the sidebar.
 *
 * One surface: a `sidebar.session.action` HOC layer that renders 新对话 (the
 * tool-free `chat` agent preset) beside the shell's own 新会话 button.
 */
window.__ModuleLoader__.load({
  id: 'dsh-chat-mode',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const SLOT = 'sidebar.session.action'
    const CHAT_PRESET = 'chat'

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

    /** Build the row layer; `start` opens a chat-mode task. */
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
