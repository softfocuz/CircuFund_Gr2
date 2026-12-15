export default function MoneyCard({
  label,
  amount,
  caption,
  footLeft,
  footRight,
  image,
  imageAlt,
  locked = false,
}) {
  return (
    <div className={`money-card ${locked ? "locked" : ""}`}>

      {/* Card Header */}
      <div className="mc-top">
        <div className="stack-sm" style={{ gap: 4 }}>
          <span className="eyebrow">{label}</span>

          {caption && (
            <span className="small text-2">{caption}</span>
          )}
        </div>
      </div>

      {/* Wallet Image */}
      <div className="mc-image-container">
        {image && (
          <img
            src={image}
            alt={imageAlt || label}
            className="mc-wallet-image"
          />
        )}
      </div>

      {/* Balance */}
      <div className="mc-balance">{amount}</div>

      {/* Footer */}
      <div className="mc-foot">
        <span>{footLeft}</span>
        <span className="right">{footRight}</span>
      </div>

    </div>
  );
}