import React, { useContext, useState } from "react";
import "./AdminDashboard.css";
import AddTransaction from "./Components/AddTransaction";
import AddMember from "./Components/AddMember";
import AddBook from "./Components/AddBook";
import AddCategory from "./Components/AddCategory";
import AdminProfile from "./Components/AdminProfile";
import GetMember from "./Components/GetMember";
import Reservations from "./Components/Reservations";
import Return from "./Components/Return";

import LibraryBooksIcon from "@material-ui/icons/LibraryBooks";
import AccountCircleIcon from "@material-ui/icons/AccountCircle";
import BookIcon from "@material-ui/icons/Book";
import ReceiptIcon from "@material-ui/icons/Receipt";
import PersonAddIcon from "@material-ui/icons/PersonAdd";
import DoubleArrowIcon from "@material-ui/icons/DoubleArrow";
import CloseIcon from "@material-ui/icons/Close";
import AccountBoxIcon from "@material-ui/icons/AccountBox";
import AssignmentReturnIcon from "@material-ui/icons/AssignmentReturn";
import PowerSettingsNewIcon from "@material-ui/icons/PowerSettingsNew";
import CategoryIcon from "@material-ui/icons/Category";
import BookmarkBorderIcon from "@material-ui/icons/BookmarkBorder";
import { AuthContext } from "../../../Context/AuthContext";

const TABS = [
  { id: "profile", label: "Profile", icon: AccountCircleIcon, Component: AdminProfile },
  { id: "addbook", label: "Add Book", icon: BookIcon, Component: AddBook },
  { id: "addcategory", label: "Add Category", icon: CategoryIcon, Component: AddCategory },
  { id: "addtransaction", label: "Add Transaction", icon: ReceiptIcon, Component: AddTransaction },
  { id: "reservations", label: "Reservations", icon: BookmarkBorderIcon, Component: Reservations },
  { id: "getmember", label: "Get Member", icon: AccountBoxIcon, Component: GetMember },
  { id: "addmember", label: "Add Member", icon: PersonAddIcon, Component: AddMember },
  { id: "returntransaction", label: "Return", icon: AssignmentReturnIcon, Component: Return },
];

function AdminDashboard() {
  const [active, setActive] = useState("profile");
  const [sidebar, setSidebar] = useState(false);
  const { logout } = useContext(AuthContext);

  const ActiveComponent = TABS.find((tab) => tab.id === active)?.Component;

  const selectTab = (tabId) => {
    setActive(tabId);
    setSidebar(false);
  };

  const contentClass =
    active === "addtransaction"
      ? "dashboard-transactions-content"
      : active === "addmember" ||
        active === "reservations" ||
        active === "getmember" ||
        active === "returntransaction"
      ? "dashboard-addmember-content"
      : "dashboard-addbooks-content";

  return (
    <div className="dashboard">
      <div className="dashboard-card">
        <button
          type="button"
          className="sidebar-toggler"
          onClick={() => setSidebar(!sidebar)}
          aria-label={sidebar ? "Close dashboard menu" : "Open dashboard menu"}
          aria-expanded={sidebar}
          aria-controls="admin-dashboard-nav"
        >
          {sidebar ? (
            <CloseIcon aria-hidden="true" />
          ) : (
            <DoubleArrowIcon aria-hidden="true" />
          )}
        </button>

        <nav
          id="admin-dashboard-nav"
          className={sidebar ? "dashboard-options active" : "dashboard-options"}
          aria-label="Admin workspace"
        >
          <div className="dashboard-logo">
            <span className="dashboard-logo-mark">
              <LibraryBooksIcon aria-hidden="true" />
            </span>
            <div className="dashboard-logo-text">
              <p className="logo-name">
                Libro<span>.</span>
              </p>
              <span className="logo-caption">Admin studio</span>
            </div>
          </div>
          <p className="dashboard-nav-label">Workspace</p>
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const clicked = active === tab.id;
            return (
              <button
                type="button"
                key={tab.id}
                className={`dashboard-option ${clicked ? "clicked" : ""}`}
                aria-current={clicked ? "page" : undefined}
                onClick={() => selectTab(tab.id)}
              >
                <Icon className="dashboard-option-icon" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            className="dashboard-option dashboard-logout"
            onClick={logout}
          >
            <PowerSettingsNewIcon
              className="dashboard-option-icon"
              aria-hidden="true"
            />
            Log out
          </button>
        </nav>

        <div className="dashboard-option-content">
          {ActiveComponent && (
            <div className={contentClass}>
              <ActiveComponent />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminDashboard;
