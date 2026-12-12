/** Biểu tượng xuất Excel: tờ bảng tính màu xanh có chữ X, dùng thay icon viền cho các nút xuất file */
export function ExcelIcon({ size = 18 }: { size?: number }) {
  return (
    <span className="anticon excel-icon" role="img" aria-hidden>
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="7" y="3" width="14" height="18" rx="2" fill="#21a366" />
        <path d="M14 3h5a2 2 0 0 1 2 2v3h-7z" fill="#33c481" />
        <path d="M14 16h7v3a2 2 0 0 1-2 2h-5z" fill="#185c37" />
        <path d="M14 9.5h7M14 14.5h7" stroke="#fff" strokeOpacity=".5" />
        <rect x="2.5" y="6.5" width="11" height="11" rx="1.8" fill="#107c41" />
        <path d="M5.6 9.3 10.4 14.7M10.4 9.3 5.6 14.7" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </span>
  )
}
