import React from 'react'
import { Link } from 'react-router-dom'
import './Footer.css'

import TwitterIcon from '@material-ui/icons/Twitter';
import LinkedInIcon from '@material-ui/icons/LinkedIn';
import TelegramIcon from '@material-ui/icons/Telegram';
import InstagramIcon from '@material-ui/icons/Instagram';
import LocalLibraryIcon from '@material-ui/icons/LocalLibrary';
import EmailIcon from '@material-ui/icons/Email';
import PhoneIcon from '@material-ui/icons/Phone';
import PlaceIcon from '@material-ui/icons/Place';
import AccessTimeIcon from '@material-ui/icons/AccessTime';

function Footer() {
    return (
        <footer className="footer">
            <div className="footer-top section-shell display-flex">
                <div className="footer-brand">
                    <Link to="/" className="footer-logo">
                        <span className="footer-logo-mark"><LocalLibraryIcon /></span>
                        <span className="footer-logo-name">Libro<span>.</span></span>
                    </Link>
                    <p className="footer-blurb">
                        A modern campus library — discover stories, reserve a copy online
                        and pick it up on your date. Read at your own pace for ten quiet days.
                    </p>
                    <div className="contact-social">
                        <a href="#home" className="social-icon" aria-label="Twitter"><TwitterIcon /></a>
                        <a href="#home" className="social-icon" aria-label="LinkedIn"><LinkedInIcon /></a>
                        <a href="#home" className="social-icon" aria-label="Telegram"><TelegramIcon /></a>
                        <a href="#home" className="social-icon" aria-label="Instagram"><InstagramIcon /></a>
                    </div>
                </div>

                <div className="footer-column">
                    <h4>Visit us</h4>
                    <p className="footer-line"><PlaceIcon /> IIT Dholakpur, India</p>
                    <p className="footer-line"><EmailIcon /> hello@libro.library</p>
                    <p className="footer-line"><PhoneIcon /> +91 91234 567890</p>
                </div>

                <div className="footer-column">
                    <h4>Opening hours</h4>
                    <p className="footer-line"><AccessTimeIcon /> Mon – Fri · 8:00 AM – 8:00 PM</p>
                    <p className="footer-line"><AccessTimeIcon /> Saturday · 9:00 AM – 5:00 PM</p>
                    <p className="footer-line"><AccessTimeIcon /> Sunday · Closed</p>
                    <p className="footer-note">Librarian on desk · Room 104</p>
                </div>
                
            </div>

        </footer>
    )
}

export default Footer
