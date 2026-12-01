import React from 'react';
import { useNavigate } from 'react-router-dom';
import facultyTransitImage from '../assets/faculty-transit.svg';
import hostelGuestImage from '../assets/hostel-guest.svg';
import dormitoryImage from '../assets/dormitory.svg';
import hostelMessImage from '../assets/hostel-mess.svg';
import campusShuttleImage from '../assets/faculty-transit.png';
import academicConferenceImage from '../assets/academic-conference.svg';

export const AboutPage: React.FC = () => {
  const navigate = useNavigate();
  const goToApplication = () => navigate('/#visitor-application');

  return (
    <div className="ctu-public-page ctu-about-page">
      <main className="ctu-public-main">
        <header className="ctu-about-intro">
          <span>CT University • Visitor Services</span>
          <h1>Campus hospitality, thoughtfully arranged.</h1>
          <p>
            Learn about visitor accommodation, dining, transportation and campus services
            available to visiting academics, families and university guests.
          </p>
          <button type="button" className="ctu-primary-action" onClick={goToApplication}>
            Back to application form <span aria-hidden="true">→</span>
          </button>
        </header>

        <section className="ctu-stay-gallery" aria-labelledby="ctu-accommodation-heading">
          <header className="ctu-editorial-heading">
            <div>
              <span>01 / Campus Accommodation</span>
              <h2 id="ctu-accommodation-heading">Rest, work and arrive ready.</h2>
            </div>
            <p>Purposeful spaces for visiting examiners, guest faculty, parents and academic delegates.</p>
          </header>
          <div className="ctu-stay-mosaic">
            <article className="ctu-feature-stay">
              <img src={facultyTransitImage} alt="Faculty Transit Quarters room" />
              <div className="ctu-image-caption">
                <span>Featured stay</span>
                <h3>Faculty Transit Quarters</h3>
                <p>Study desk, Wi-Fi and a quiet attached-bathroom room.</p>
              </div>
            </article>
            <article className="ctu-support-stay">
              <img src={hostelGuestImage} alt="Hostel guest wing room" />
              <div>
                <span>Hostel Guest Wing</span>
                <h3>Twin-room comfort</h3>
              </div>
            </article>
            <article className="ctu-support-stay ctu-support-stay-tall">
              <img src={dormitoryImage} alt="Common dormitory accommodation" />
              <div>
                <span>Group accommodation</span>
                <h3>Common Dormitory</h3>
              </div>
            </article>
          </div>
        </section>

        <section className="ctu-dining-editorial">
          <div className="ctu-dining-image">
            <img src={hostelMessImage} alt="Vegetarian hostel mess dining experience" />
          </div>
          <div className="ctu-dining-copy">
            <span>02 / Campus Dining</span>
            <h2>Food that feels at home.</h2>
            <p>Vegetarian hostel mess dining with breakfast, lunch and dinner meal passes coordinated by the campus mess desk.</p>
            <button type="button" className="ctu-editorial-link" onClick={goToApplication}>
              Add mess meals <span>→</span>
            </button>
          </div>
        </section>

        <section className="ctu-shuttle-editorial">
          <img src={campusShuttleImage} alt="Campus gate shuttle" />
          <aside>
            <span>03 / Campus Transportation</span>
            <h2>From gate to department.</h2>
            <p>Coordinate an arrival shuttle or campus gate pickup with the transport desk.</p>
            <button type="button" className="ctu-editorial-link" onClick={goToApplication}>
              Request a shuttle <span>→</span>
            </button>
          </aside>
        </section>

        <section className="ctu-visitors-editorial">
          <div className="ctu-visitors-copy">
            <span>04 / Academic Visitors</span>
            <h2>For the people shaping the university.</h2>
            <p>Clearance and campus services for external examiners, visiting faculty, conference delegates and academic guests.</p>
          </div>
          <img src={academicConferenceImage} alt="Academic conference and visiting scholars" />
        </section>

        <section className="ctu-facilities-editorial">
          <header>
            <div>
              <span>05 / Campus Facilities</span>
              <h2>Everything for a considered visit.</h2>
            </div>
            <button type="button" className="ctu-editorial-link" onClick={goToApplication}>
              Apply for campus services <span>→</span>
            </button>
          </header>
          <div>
            <article><small>01</small><h3>Transit lodging</h3><p>Faculty rooms and hostel guest wings.</p></article>
            <article><small>02</small><h3>Hostel dining</h3><p>Breakfast, lunch and dinner passes.</p></article>
            <article><small>03</small><h3>Gate shuttle</h3><p>Pickup and department transport.</p></article>
            <article><small>04</small><h3>Visitor clearance</h3><p>Digital entry reference and tracking.</p></article>
          </div>
        </section>

        <div style={{ maxWidth: '1180px', margin: '0 auto 3.5rem', padding: '0 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Planning an upcoming campus visit? Review check-in ID rules, curfew hours, and mess timings.
          </span>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/guidelines')}>
            View Campus Visitor Guidelines →
          </button>
        </div>

        <footer className="ctu-footer">
          <div>
            <strong>CT University</strong>
            <span>Campus Lodging & Hostel Mess Portal</span>
          </div>
          <div>
            <span>Ferozepur Road, Ludhiana, Punjab</span>
            <span>Department of Computer Science & Engineering</span>
          </div>
        </footer>
      </main>
    </div>
  );
};
