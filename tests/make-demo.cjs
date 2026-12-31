'use strict';
// Makes the demo list of the README: node tests/make-demo.cjs <folder> [day]
// Every company, offer and answer here is invented. The days are counted back from the day given, or from today.
const fs = require('node:fs');
const path = require('node:path');
const { parseDay, addDays } = require('../skills/internship-tracker/scripts/lib/days.cjs');
const { makeClock } = require('../skills/internship-tracker/scripts/lib/clock.cjs');
const { encodeValue } = require('../skills/internship-tracker/scripts/lib/csv.cjs');

// days ago, company, role, place, status, CV, note
const DEMO = [
  [62, 'Blue Lantern Studio', 'Web Developer Intern', 'Casablanca', 'refused', 'cv-web-fr.pdf', 'They wanted someone for 12 months'],
  [62, 'Orange Kite Systems', 'Data Analyst Intern', 'Rabat', 'refused', 'cv-data-fr.pdf', ''],
  [60, 'Silver Fern Analytics', 'Data Engineer Intern', 'Remote', 'interview', 'cv-data-en.pdf', 'Interview with the data team, "very kind"'],
  [57, 'Paper Boat Software', 'Backend Developer Intern', 'Lyon', 'sent', 'cv-web-fr.pdf', ''],
  [57, 'Green Hill Robotics', 'Computer Vision Intern', 'Grenoble', 'answered', 'cv-data-en.pdf', 'They ask for my dates'],
  [55, 'Old Mill Foods', 'IT Support Intern', 'Marrakech', 'sent', 'cv-web-fr.pdf', ''],
  [53, 'Quiet Harbor Logistics', 'Business Intelligence Intern', 'Tangier', 'refused', 'cv-data-fr.pdf', ''],
  [50, 'Copper Owl', 'Machine Learning Intern', 'Remote', 'sent', 'cv-data-en.pdf', ''],
  [50, 'Seven Bridges Water', 'Data Analyst Intern', 'Fes', 'sent', 'cv-data-fr.pdf', ''],
  [48, 'Lemon Street Games', 'Python Developer Intern', 'Montpellier', 'refused', 'cv-web-fr.pdf', ''],
  [46, 'North Window Energy', 'Data Engineer Intern', 'Paris', 'accepted', 'cv-data-fr.pdf', 'Six months from February, answer before Friday'],
  [43, 'Tin Drum Radio', 'Full Stack Intern', 'Remote', 'sent', 'cv-web-en.pdf', ''],
  [43, 'Little Comet Space', 'Cloud Intern', 'Toulouse', 'refused', 'cv-data-en.pdf', ''],
  [41, 'Red Umbrella Insurance', 'Data Governance Intern', 'Casablanca', 'sent', 'cv-data-fr.pdf', ''],
  [39, 'Stone Garden Hotels', 'Web Developer Intern', 'Agadir', 'skipped', '', 'Not paid, and the student pays for the training'],
  [36, 'Velvet Compass Travel', 'Data Analyst Intern', 'Lisbon', 'answered', 'cv-data-en.pdf', ''],
  [36, 'Morning Tram', 'Mobile Developer Intern', 'Brussels', 'sent', 'cv-web-en.pdf', ''],
  [34, 'Pine and Pixel', 'Frontend Developer Intern', 'Remote', 'sent', 'cv-web-en.pdf', ''],
  [32, 'Glass Turtle Health', 'Data Engineer Intern', 'Nantes', 'interview', 'cv-data-fr.pdf', 'Second interview on video'],
  [29, 'Wooden Whale Shipping', 'Automation Intern', 'Marseille', 'sent', 'cv-data-fr.pdf', ''],
  [29, 'Cloudberry Bank', 'Power BI Intern', 'Casablanca', 'sent', 'cv-data-fr.pdf', ''],
  [29, 'Yellow Door Schools', 'Python Developer Intern', 'Rabat', 'refused', 'cv-web-fr.pdf', ''],
  [27, 'Slow River Paper', 'Data Analyst Intern', 'Lille', 'sent', 'cv-data-fr.pdf', ''],
  [25, 'Tall Cedar Forestry', 'Geographic Data Intern', 'Ifrane', 'sent', 'cv-data-fr.pdf', ''],
  [22, 'Second Moon Optics', 'Computer Vision Intern', 'Remote', 'answered', 'cv-data-en.pdf', ''],
  [22, 'Hidden Orchard', 'Data Engineer Intern', 'Remote', 'sent', 'cv-data-en.pdf', ''],
  [20, 'Brass Beetle Audio', 'Signal Processing Intern', 'Lyon', 'sent', 'cv-data-en.pdf', ''],
  [18, 'Paper Boat Software', 'Data Analyst Intern', 'Lyon', 'refused', 'cv-data-fr.pdf', 'Another role in the same company'],
  [15, 'Winter Fox Outdoor', 'Web Developer Intern', 'Annecy', 'sent', 'cv-web-fr.pdf', ''],
  [15, 'Salt and Signal', 'Cloud Intern', 'Remote', 'sent', 'cv-data-en.pdf', ''],
  [15, 'Round Table Legal', 'Document Automation Intern', 'Paris', 'interview', 'cv-data-fr.pdf', ''],
  [13, 'Kind Giant Toys', 'Business Intelligence Intern', 'Barcelona', 'sent', 'cv-data-en.pdf', ''],
  [11, 'The Very Long Name Institute for Applied Research on Small Data', 'Research Intern in Statistics and Data Engineering', 'Strasbourg', 'sent', 'cv-data-en.pdf', ''],
  [9, 'Lucky Anchor', 'Data Engineer Intern', 'Remote', 'sent', 'cv-data-en.pdf', ''],
  [8, 'Maple Rocket', 'Machine Learning Intern', 'Remote', 'sent', 'cv-data-en.pdf', ''],
  [8, 'Blue Lantern Studio', 'Data Engineer Intern', 'Casablanca', 'sent', 'cv-data-fr.pdf', 'New offer, new team'],
  [8, 'Ink and Iron Press', 'Web Developer Intern', 'Rabat', 'sent', 'cv-web-fr.pdf', ''],
  [8, 'Sunday Bicycle', 'Data Analyst Intern', 'Amsterdam', 'answered', 'cv-data-en.pdf', ''],
  [6, 'Clay Lighthouse', 'Data Governance Intern', 'Casablanca', 'sent', 'cv-data-fr.pdf', ''],
  [5, 'Honest Pepper', 'Python Developer Intern', 'Remote', 'sent', 'cv-web-en.pdf', ''],
  [3, 'Tiny Glacier', 'Data Engineer Intern', 'Geneva', 'sent', 'cv-data-en.pdf', ''],
  [3, 'Marble Sparrow', 'Power BI Intern', 'Lyon', 'sent', 'cv-data-fr.pdf', ''],
  [1, 'Friendly Volcano', 'Cloud Intern', 'Remote', 'sent', 'cv-data-en.pdf', ''],
  [1, 'Silk Road Bakery', 'IT Support Intern', 'Marrakech', 'sent', 'cv-web-fr.pdf', ''],
  [0, 'Night Library', 'Data Engineer Intern', 'Remote', 'sent', 'cv-data-en.pdf', ''],
  [2, 'Bright Pebble', 'Data Analyst Intern', 'Remote', 'found', '', 'Closes at the end of the month'],
  [1, 'Coral Typewriter', 'Machine Learning Intern', 'Paris', 'prepared', 'cv-data-fr.pdf', 'The letter is ready'],
  [0, 'Golden Teapot', 'Web Developer Intern', 'Remote', 'approved', 'cv-web-en.pdf', ''],
];

function demoText(today) {
  const lines = DEMO.map(([ago, company, role, location, status, cv, note], index) => (
    [addDays(today, -ago), company, role, location, `https://example.com/jobs/${101 + index}`, '', status, cv, note].map((value) => encodeValue(value, ',')).join(',')));
  return `${['date,company,role,location,link,score,status,cv_used,note', ...lines].join('\n')}\n`;
}

if (require.main === module) {
  const [folder, day] = process.argv.slice(2);
  const now = makeClock()();
  const today = day ? parseDay(day, now) : now;
  if (!folder || !today) {
    process.stderr.write('Usage: node tests/make-demo.cjs <folder> [2026-12-31]\n');
    process.exitCode = 1;
  } else {
    fs.mkdirSync(folder, { recursive: true });
    const file = path.join(folder, 'applications.csv');
    try {
      fs.writeFileSync(file, demoText(today), { flag: 'wx' });
      process.stdout.write(`${file}\nInvented data, for ${today}\n`);
    } catch (error) {
      process.stderr.write(error.code === 'EEXIST' ? `${file} already exists. Choose another folder.\n` : `${error.message}\n`);
      process.exitCode = 1;
    }
  }
}

module.exports = { demoText };
