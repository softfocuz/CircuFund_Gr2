export default function MoneyCard({
  label,
  amount,
  caption,
  footLeft,
  footRight,
  image,
  imageAlt,
  locked = false,
  wallet = true, // pass wallet={false} for the original flat card look
}) {
  return (
    <div className={`money-card ${wallet ? "wallet" : ""} ${locked ? "locked" : ""}`}>
      {/* Wallet flap with snap button */}
      <div className="wallet-flap">
        <div className="wallet-flap-face">
          <div className="mc-top">
            <div className="stack-sm" style={{ gap: 4 }}>
              <span className="eyebrow">{label}</span>
              {caption && <span className="small text-2">{caption}</span>}
            </div>
          </div>
        </div>
        {wallet && <span className="wallet-snap" aria-hidden="true" />}
      </div>

      {/* Inside of the wallet */}
      <div className="wallet-body">
        {image && (
          <div className="mc-image-container">
            <img src={image} alt={imageAlt || label} className="mc-wallet-image" />
          </div>
        )}
        <div className="mc-balance">{amount}</div>
      </div>

      {/* Card pocket */}
      <div className="mc-foot">
        <span>{footLeft}</span>
        <span className="right">{footRight}</span>
      </div>
    </div>
  );
}
