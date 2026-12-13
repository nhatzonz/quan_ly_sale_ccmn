import { SnippetsOutlined } from '@ant-design/icons'
import { App, Button, Tooltip } from 'antd'

/** Nút dán tin nhắn vừa sao chép. Trình duyệt chỉ cho đọc bộ nhớ tạm trên HTTPS hoặc localhost, nơi khác thì ẩn nút */
export function PasteButton({ onPaste }: { onPaste: (text: string) => void }) {
  const { message } = App.useApp()
  if (!window.isSecureContext || !navigator.clipboard?.readText) return null
  return (
    <Tooltip title="Dán tin nhắn vừa sao chép">
      <Button
        type="text"
        aria-label="Dán tin nhắn vừa sao chép"
        icon={<SnippetsOutlined style={{ fontSize: 18, color: '#258255' }} />}
        onClick={async () => {
          try {
            const text = await navigator.clipboard.readText()
            if (!text.trim()) return message.info('Bộ nhớ tạm đang trống')
            onPaste(text)
          } catch {
            message.info('Trình duyệt không cho đọc bộ nhớ tạm, hãy nhấn giữ ô bên dưới rồi chọn Dán')
          }
        }}
      />
    </Tooltip>
  )
}
