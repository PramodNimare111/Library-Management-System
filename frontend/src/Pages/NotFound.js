import React from "react";
import { Link } from "react-router-dom";
import "./NotFound.css";
import MenuBookIcon from "@material-ui/icons/MenuBook";
import ArrowBackIcon from "@material-ui/icons/ArrowBack";

function NotFound() {
  return (
    <main className="notfound-page">
      <div className="notfound-card">
        <span className="notfound-icon" aria-hidden="true">
          <MenuBookIcon />
        </span>
        <p className="notfound-code">404</p>
        <h1 className="notfound-title">This shelf is empty.</h1>
        <p className="notfound-text">
          The page you were looking for has been moved, returned, or never made
          it into the catalogue.
        </p>
        <div className="notfound-actions">
          <Link className="notfound-btn primary" to="/">
            <ArrowBackIcon /> Back to home
          </Link>
          <Link className="notfound-btn" to="/books">
            Browse the books
          </Link>
        </div>
      </div>
    </main>
  );
}

export default NotFound;
