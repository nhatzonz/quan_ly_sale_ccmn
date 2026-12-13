import { PhoneFilled } from '@ant-design/icons'

/** Hai nút gọi và nhắn Zalo cho khách. phone là số đã chuẩn hoá (bắt đầu bằng 0) */
export function ContactButtons({ phone }: { phone: string }) {
  return (
    <span className="contact-btns">
      <a className="contact-btn" href={`tel:${phone}`} aria-label={`Gọi khách ${phone}`} title="Gọi khách">
        <PhoneFilled />
      </a>
      <a
        className="contact-btn is-zalo"
        href={`https://zalo.me/${phone}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Nhắn Zalo cho khách ${phone}`}
        title="Nhắn Zalo"
      >
        Zalo
      </a>
    </span>
  )
}
