import React from 'react'
import { Link } from 'react-router-dom'
import './PhotoGallery.css'
import ArrowForwardIcon from '@material-ui/icons/ArrowForward'

const PHOTOS = [
    {
        src: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=80",
        caption: "The reading hall",
        span: "wide"
    },
    {
        src: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=900&q=80",
        caption: "Quiet aisles",
        span: "tall"
    },
    {
        src: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=80",
        caption: "This week's picks",
        span: ""
    },
    {
        src: "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=900&q=80",
        caption: "A corner to unwind",
        span: ""
    },
    {
        src: "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=900&q=80",
        caption: "Slow afternoons",
        span: ""
    },
    {
        src: "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=1200&q=80",
        caption: "Endless shelves",
        span: "wide"
    }
]

function PhotoGallery() {
    return (
        <section className="photogallery-container">
            <div className="section-shell">
                <div className="section-head gallery-head">
                    <div>
                        <p className="section-kicker">Inside the library</p>
                        <h2 className="section-heading photogallery-title">
                            A place worth <em>lingering</em> in
                        </h2>
                    </div>
                    <Link to="/books" className="gallery-cta">
                        Browse the collection
                        <ArrowForwardIcon />
                    </Link>
                </div>

                <div className="photogallery-images">
                    {PHOTOS.map((photo) => (
                        <figure className={`gallery-item ${photo.span ? `gallery-${photo.span}` : ""}`} key={photo.src}>
                            <img src={photo.src} alt={photo.caption} loading="lazy" />
                            <figcaption>{photo.caption}</figcaption>
                        </figure>
                    ))}
                </div>
            </div>
        </section>
    )
}

export default PhotoGallery
