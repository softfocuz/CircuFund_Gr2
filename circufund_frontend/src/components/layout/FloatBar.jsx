
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ROLES } from "../../constants/statuses";
import { Icon } from "../common/Icons";
import DateTime from "../common/DateTime";
import NotificationBell from "./NotificationBell";
import SearchEngine from "../common/SearchEngine";
import { flatNavigation } from "./navigation";
import { initials } from "./Sidebar";

const BASE = {
  admin: "/admin",
  organizer: "/organizer",
  member: "/member"
};

export default function FloatBar({ onMenu }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const menuRef = useRef(null);

  useEffect(() => {
    const close = (e) =>
      menuRef.current &&
      !menuRef.current.contains(e.target) &&
      setMenuOpen(false);

    document.addEventListener("mousedown", close);

    return () => {
      document.removeEventListener("mousedown", close);
    };
  }, []);

  const pages = flatNavigation(user.role);

  const suggestions = pages
    .filter((p) =>
      p.label.toLowerCase().includes(query.toLowerCase())
    )
    .map((p) => ({
      key: p.to,
      label: p.label,
      hint: "Go to page",
      icon: p.icon,
      to: p.to
    }));

  return (
    <>
      {/* FLOAT BAR CUSTOM STYLES */}
      <style>
        {`
          .float-home-links {
            display: flex;
            align-items: center;
            gap: 5px;
            flex-shrink: 0;
          }

          .float-home-link {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            padding: 9px 12px;
            color: #555545;
            background: transparent;
            text-decoration: none;
            font-size: 13px;
            font-weight: 500;
            border-radius: 8px;
            cursor: pointer;
            white-space: nowrap;
            transition: all 0.2s ease;
          }

          .float-home-link:hover {
            background-color: #f0f0e8;
            color: #888869;
          }

          .float-home-link svg {
            flex-shrink: 0;
          }

          .float-home-link:focus-visible {
            outline: 2px solid #888869;
            outline-offset: 2px;
          }

          @media (max-width: 850px) {
            .float-home-link {
              padding: 9px;
            }

            .float-home-link span {
              display: none;
            }
          }

          @media (max-width: 480px) {
            .float-home-links {
              gap: 2px;
            }
          }
        `}
      </style>

      <header className="float-bar">

        {/* MENU BUTTON */}
        <button
          type="button"
          className="icon-btn menu-btn"
          onClick={onMenu}
          aria-label="Open menu"
        >
          <Icon name="menu" />
        </button>

        {/* HOME, ABOUT US AND CONTACT */}
        <nav
          className="float-home-links"
          aria-label="Main navigation"
        >
          <Link
            to="/"
            className="float-home-link"
            title="Back to Home"
          >
            <Icon name="home" size={16} />
            <span>Home</span>
          </Link>

          <Link
            to="/#members"
            className="float-home-link"
            title="About Us"
          >
            <Icon name="users" size={16} />
            <span>About Us</span>
          </Link>

          <Link
            to="/#contact"
            className="float-home-link"
            title="Contact Us"
          >
            <Icon name="mail" size={16} />
            <span>Contact</span>
          </Link>
        </nav>

        <div className="grow" />

        {/* DATE AND TIME */}
        <DateTime />

        {/* NOTIFICATIONS */}
        <NotificationBell />

        {/* ACCOUNT MENU */}
        <div className="dropdown" ref={menuRef}>
          <button
            type="button"
            className="icon-btn"
            style={{
              width: "auto",
              padding: "0 4px"
            }}
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Account menu"
          >
            <span
              className="avatar"
              style={{
                width: 32,
                height: 32,
                fontSize: 12
              }}
            >
              {initials(user.full_name)}
            </span>
          </button>

          {menuOpen ? (
            <div
              className="dropdown-panel"
              style={{ width: 250 }}
            >
              <div
                className="dropdown-head"
                style={{
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: 2
                }}
              >
                <strong>{user.full_name}</strong>

                <span className="tiny muted">
                  {ROLES[user.role]} · {user.email}
                </span>
              </div>

              {/* MY PROFILE */}
              <Link
                className="dropdown-item"
                to={`${BASE[user.role]}/profile`}
                onClick={() => setMenuOpen(false)}
              >
                <Icon name="user" size={16} />
                My profile
              </Link>

              {/* USER GUIDE */}
              {user.role !== "admin" ? (
                <Link
                  className="dropdown-item"
                  to={`${BASE[user.role]}/guide`}
                  onClick={() => setMenuOpen(false)}
                >
                  <Icon name="book" size={16} />
                  User guide
                </Link>
              ) : null}

              {/* SIGN OUT */}
              <button
                type="button"
                className="dropdown-item"
                onClick={logout}
              >
                <Icon name="logout" size={16} />
                Sign out
              </button>
            </div>
          ) : null}
        </div>
      </header>
    </>
  );
}
