'use strict';
// Two invented mailboxes, with what a careful person would find in them. Every student, company and email here is invented.
// "first" was used to write the rules. "second" was written before the rules and kept aside, to measure them.
const ME = 'Sam Rivers <sam.rivers@student.example>';
const CV = ['CV_Sam_Rivers.pdf'];

function box() {
  const messages = [];
  const put = (sent, day, other, subject, text, more = {}) => {
    const id = `m${messages.length + 1}`;
    messages.push({ id, threadId: more.thread || id, date: `2026-${day.includes('T') ? day : `${day}T10:00:00`}`, from: sent ? ME : other, to: sent ? other : ME, subject, text, attachments: [], sent, ...more });
  };
  return { messages, out: (...args) => put(true, ...args), into: (...args) => put(false, ...args) };
}

// ---------- The first mailbox ----------

function first() {
  const { messages, out, into } = box();
  const linkedin = 'LinkedIn <jobs-noreply@linkedin.com>';

  // Applications by email, with their follow-ups and answers
  out('12-01', 'rh@bluelantern.example', 'Candidature - Stage Data Engineer - Sam Rivers', "Madame, Monsieur,\n\nActuellement étudiant en cinquième année, je vous adresse ma candidature pour un stage de fin d'études de six mois au sein de Blue Lantern.\nVous trouverez ci-joint mon CV et ma lettre de motivation.\n\nCordialement,\nSam Rivers", { thread: 't1', attachments: ['CV_Sam_Rivers.pdf', 'Lettre_de_motivation.pdf'] });
  out('12-10', 'rh@bluelantern.example', 'Re: Candidature - Stage Data Engineer - Sam Rivers', 'Bonjour,\n\nJe me permets de revenir vers vous concernant ma candidature envoyée le 1er décembre. Je reste très motivé.\n\nCordialement,\nSam', { thread: 't1', attachments: CV });
  into('12-12', 'Claire Dumas <claire.dumas@bluelantern.example>', 'Re: Candidature - Stage Data Engineer - Sam Rivers', "Bonjour Sam,\n\nMerci pour votre candidature, votre profil nous intéresse. Nous souhaitons vous proposer un entretien en visio mardi à 14 h.\n\nClaire Dumas\n\nLe jeu. 10 déc. 2026 à 10:00, Sam Rivers a écrit :\n> Je me permets de revenir vers vous", { thread: 't1' });
  out('12-12T15:00:00', 'claire.dumas@bluelantern.example', 'Re: Candidature - Stage Data Engineer - Sam Rivers', 'Bonjour,\n\nMerci pour votre retour. Je confirme ma disponibilité mardi à 14 h.\n\nSam', { thread: 't1' });
  out('12-02', 'careers@orangekite.example', 'Application for the Data Analyst Internship', 'Dear hiring team,\n\nI am writing to apply for the Data Analyst internship at Orange Kite. Please find attached my resume.\n\nBest regards,\nSam Rivers', { attachments: ['Sam-Rivers-Resume.pdf'] });
  into('12-15', 'Orange Kite Recruiting <noreply@orangekite.example>', 'Your application at Orange Kite', 'Dear Sam,\n\nThank you for your interest in Orange Kite. After careful consideration, we have decided to move forward with other candidates for the Data Analyst internship.\n\nWe wish you every success.');
  out('12-04', 'recrutement@clairrivage.example', 'Candidature spontanée', "Bonjour,\n\nJe suis à la recherche d'un stage de six mois en développement. Je vous propose ma candidature et vous joins mon CV.\n\nSam Rivers", { attachments: ['cv-dev-fr.pdf'] });
  into('12-04T10:01:00', 'Clair Rivage <noreply@clairrivage.example>', 'Accusé de réception', 'Bonjour,\n\nNous accusons réception de votre candidature et nous vous en remercions. Notre équipe recrutement reviendra vers vous.');
  out('12-05', 'jobs@wrong-address.example', 'Internship application - Web Developer', 'Hello,\n\nI would like to apply for a web developer internship. My CV is attached.\n\nSam', { thread: 't5', attachments: CV });
  into('12-05T10:01:00', 'Mail Delivery Subsystem <mailer-daemon@googlemail.com>', 'Delivery Status Notification (Failure)', "Address not found. Your message wasn't delivered to jobs@wrong-address.example because the address couldn't be found.", { thread: 't5' });
  out('12-06', 'contact@oldmillfoods.example', 'Demande de stage PFE - Business Intelligence', "Bonjour,\n\nÉtudiant ingénieur, je souhaiterais effectuer un stage au sein de votre entreprise à partir de février. Vous trouverez mon CV en pièce jointe.\n\nSam Rivers", { thread: 't6', attachments: CV });
  into('12-09', 'Nadia <contact@oldmillfoods.example>', 'Re: Demande de stage PFE - Business Intelligence', 'Bonjour Sam,\n\nVotre message a été transmis à notre responsable informatique. Pouvez-vous nous préciser vos dates ?\n\nNadia', { thread: 't6' });
  out('12-07', 'rh@moulinbleu.example', 'Candidature au stage Analyste de données', 'Madame, Monsieur,\n\nJe vous soumets ma candidature au stage Analyste de données. Mon CV est joint à ce message.\n\nSam Rivers', { thread: 't7', attachments: CV });
  into('12-07T10:02:00', 'Moulin Bleu RH <rh@moulinbleu.example>', 'Réponse automatique : Candidature au stage Analyste de données', "Bonjour, je suis absent du bureau jusqu'au 14 décembre. En cas d'urgence, contactez l'accueil.", { thread: 't7' });
  into('12-17', 'Moulin Bleu RH <rh@moulinbleu.example>', 'Re: Candidature au stage Analyste de données', 'Bonjour,\n\nNous avons étudié votre dossier avec attention. Nous sommes au regret de ne pas pouvoir donner une suite favorable à votre candidature.\n\nBonne continuation.', { thread: 't7' });
  out('12-20', 'rh@bluelantern.example', 'Candidature au poste de Développeur Web', 'Bonjour,\n\nJe vous adresse également ma candidature au poste de Développeur Web, stage de quatre mois. CV joint.\n\nSam Rivers', { attachments: CV });
  out('12-08', 'hello@pinepixel.example', 'Frontend internship', "Hi,\n\nI'm applying for your frontend internship. My portfolio is here: https://sam.example\n\nSam");
  out('12-08T11:00:00', 'recrutement.petitport@gmail.example', 'Candidature pour un stage', 'Bonjour,\n\nJe souhaite rejoindre Petit Port pour un stage de deux mois. Ci-joint mon CV.\n\nSam Rivers', { attachments: CV });
  out('12-09', 'jardinsecret@jardinsecret.example', 'Relance candidature', "Bonjour,\n\nJ'ai postulé sur votre site il y a trois semaines et je n'ai pas eu de retour. Où en est ma candidature ?\n\nSam Rivers");
  out('12-11', 'prof.lemaire@univ-demo.example', 'Candidature stage de recherche en vision', "Madame la Professeure,\n\nJe vous propose ma candidature pour un stage de recherche dans votre laboratoire. Vous trouverez ci-joint mon CV et mes relevés de notes.\n\nSam Rivers", { attachments: ['cv.pdf', 'notes.pdf'] });

  // Confirmations from the job sites
  into('12-03', linkedin, 'Sam, your application was sent to Copper Owl', 'Your application was sent to Copper Owl\n\nMachine Learning Intern\nCopper Owl\nParis, France\nApplied on December 3, 2026\n\nView similar jobs you may be interested in\nData Engineer\nGolden Teapot\nLyon');
  into('12-03T10:05:00', 'Copper Owl <no-reply@us.greenhouse-mail.io>', 'Thank you for applying to Copper Owl', 'Hi Sam,\n\nThanks for applying to Copper Owl. Your application has been received and we will review it right away. If your profile is a good fit, we will contact you to schedule an interview.');
  into('12-05', linkedin, 'Your application was viewed by Copper Owl', 'Your application was viewed by Copper Owl\n\nMachine Learning Intern\nCopper Owl');
  into('12-03T12:00:00', linkedin, 'Sam, votre candidature a été envoyée à Vent du Nord', 'Votre candidature a été envoyée à Vent du Nord\n\nStagiaire Data\nVent du Nord\nLille\n\nOffres similaires\nAnalyste\nSoleil Vert');
  into('12-18', 'Vent du Nord <rh@ventdunord.example>', 'Votre candidature', 'Bonjour,\n\nMalheureusement, nous avons pris du retard dans le traitement des candidatures. Nous vous remercions de votre patience.');
  into('12-04', 'Indeed Apply <indeedapply@indeed.com>', 'Indeed Application: Python Developer Intern', '', { html: '<html><head><style>p{color:red}</style></head><body><p>Application submitted</p><p><b>Python Developer Intern</b><br>Lemon Street Games - Lyon</p><p>The following items were sent to Lemon Street Games. Good luck!</p><ul><li>Application</li><li>Resume</li></ul></body></html>' });
  into('12-06', 'Indeed <indeedapply@indeed.com>', 'Candidature Indeed : Développeur Web stagiaire', 'Candidature envoyée\n\nDéveloppeur Web stagiaire\nPapier Volant - Nantes\n\nLes éléments suivants ont été envoyés à Papier Volant. Bonne chance !');
  into('12-07', 'Silver Fern Analytics <no-reply@us.greenhouse-mail.io>', 'Thank you for applying to Silver Fern Analytics', 'Hi Sam,\n\nThank you for your interest in Silver Fern Analytics! We have received your application for the Data Engineer Intern position and are reviewing it.');
  into('12-08', 'Tiny Glacier <no-reply@hire.lever.co>', 'Thank you for your application to Tiny Glacier', 'Hi Sam,\n\nThank you for your application for the Data Engineer Intern role at Tiny Glacier. Our team is reviewing it.');
  into('12-09', 'North Window Energy <northwindow@myworkday.com>', 'Your application to North Window Energy', 'Hello Sam,\n\nWe have received your application for Cloud Intern (R-10233). You can follow it in your candidate account.');
  into('12-10', 'Équipe recrutement Cerf-Volant <notification@smartrecruiters.com>', 'Nous avons bien reçu votre candidature', "Bonjour Sam,\n\nNous avons bien reçu votre candidature pour le poste de Stagiaire BI chez Cerf-Volant.\nSans réponse de notre part sous trois semaines, veuillez considérer que votre candidature n'a pas été retenue.");
  into('12-11', 'Hidden Orchard <jobs@hiddenorchard.teamtailor-mail.com>', 'Thanks for your application!', 'Hi Sam,\n\nThanks for applying for Data Engineer Intern at Hidden Orchard. We will get back to you.');
  into('12-19', 'Maya from Hidden Orchard <maya@hiddenorchard.teamtailor-mail.com>', 'Next step', 'Hi Sam,\n\nThank you for your application. We would like to invite you to an interview with our team. Please book a slot here.');
  into('12-16', 'Tiny Glacier <no-reply@hire.lever.co>', 'Update on your application', 'Hi Sam,\n\nWe are delighted to offer you the Data Engineer Intern position at Tiny Glacier. Congratulations!');
  into('12-14', 'Kind Giant Toys <careers@kindgianttoys.example>', 'Your application', 'Dear Sam,\n\nUnfortunately, we will not be moving forward with your application for the Marketing Intern position.\n\nKind Giant Toys');
  into('12-20', 'Silver Fern Analytics <no-reply@us.greenhouse-mail.io>', 'Online assessment', 'Hi Sam,\n\nAs part of your application to Silver Fern Analytics, please complete a short coding challenge before Friday.');

  // Not applications
  into('12-01', 'LinkedIn Job Alerts <jobalerts-noreply@linkedin.com>', 'Data Engineer Intern: 30 new jobs in Paris', 'Your job alert for Data Engineer Intern\n30 new jobs match your preferences.\nData Engineer Intern\nGolden Teapot\nApply now');
  into('12-02', 'LinkedIn <jobs-listings@linkedin.com>', 'Golden Teapot is hiring a Data Engineer Intern', 'Golden Teapot is hiring. Be one of the first 10 applicants. Easy Apply.');
  into('12-02', 'Indeed <alert@indeed.com>', "12 nouvelles offres d'emploi : stage data", "Voici de nouvelles offres pour votre recherche stage data.\nStagiaire Data chez Soleil Vert\nPostulez maintenant");
  into('12-03', 'Welcome to the Jungle <hello@welcometothejungle.com>', '5 conseils pour une candidature réussie', "Bonjour,\n\nVotre candidature doit donner envie. Voici cinq conseils pour décrocher un entretien. Bonne lecture !");
  into('12-05', linkedin, "Sam, don't forget to finish your application to Red Boat", 'Finish your application to Red Boat. Your application has not been submitted yet.');
  into('12-06', 'Visa Service <noreply@visa-service.example>', 'Your visa application has been received', 'We have received your application for a short stay visa. Reference 55201.');
  into('12-06', 'Admissions <admission@univ-nord.example>', 'Votre candidature au Master Data', 'Bonjour,\n\nNous avons bien reçu votre candidature au Master Data. La commission se réunit en janvier.');
  into('12-07', 'Play Console <noreply-play@store.example>', 'Your application was submitted for review', 'Thank you. Your application "Budget Buddy" version 1.2 has been submitted and is in review on the store.');
  into('12-08', 'Julie Morel <julie.morel@talents-demo.example>', 'Opportunité de stage', "Bonjour Sam,\n\nJ'ai vu votre profil sur LinkedIn. Nous recherchons un stagiaire en data. Seriez-vous disponible pour un échange téléphonique ?");
  into('12-09', 'Prepper <news@prepper.example>', '10 interview questions you must know', 'Get ready for your next interview. Unsubscribe here.');
  into('12-10', 'Alex Friend <alex.friend@gmail.example>', 'offre', 'Salut, regarde cette offre chez Blue Lantern, postule vite !');
  into('12-10', 'Service des stages <stages@univ-nord.example>', 'Votre convention de stage', 'Bonjour,\n\nVotre convention de stage a été validée par le service des stages.');
  out('12-02', 'alex.friend@gmail.example', 'mon cv', 'Salut Alex, tu peux relire mon CV avant que je postule ? Merci !', { attachments: CV });
  out('12-03', 'mme.petit@univ-nord.example', 'Rapport de stage', 'Bonjour Madame,\n\nVous trouverez ci-joint mon rapport de stage ainsi que ma convention.\n\nSam', { attachments: ['rapport.pdf'] });
  out('12-03', 'sam.rivers@student.example', 'CV final', 'version finale', { attachments: CV });
  out('12-04', 'alex.friend@gmail.example', 'Fwd: Offre de stage chez Blue Lantern', 'Pour toi !\n\n---------- Forwarded message ---------\nFrom: rh@bluelantern.example\nNous recherchons un stagiaire', {});
  out('12-05', 'landlord@flats.example', 'Rental application', 'Hello,\n\nPlease find attached my documents for the apartment.\n\nSam', { attachments: ['id.pdf'] });
  out('12-05', 'rh@draft-company.example', 'Candidature', 'Je vous adresse ma candidature pour un stage. Ci-joint mon CV.', { attachments: CV, labels: ['Drafts'] });
  into('12-06', 'HR Dept <hr@free-money.example>', 'Congratulations, your application was accepted', 'Your application has been accepted! Send your bank details to start the internship.', { labels: ['Spam'] });
  into('12-06', 'Shop <orders@shop.example>', 'Your order has been received', 'Thank you for your order. We have received your payment.');
  into('12-07', 'Bank <info@bank.example>', 'Votre relevé', 'Votre relevé de compte est disponible.');
  into('12-08', 'Streaming <hello@stream.example>', 'Your code', 'Your code is 552013.');
  into('12-09', 'Alex Friend <alex.friend@gmail.example>', 'Re: mon cv', "J'ai relu ton CV, il est top. Bon courage pour ta candidature !");
  into('12-10', 'GitDemo <noreply@gitdemo.example>', '[sam/budget] Run failed', 'The workflow run failed.');
  into('12-11', 'Alex Friend <alex.friend@gmail.example>', 'Fwd: Votre candidature a été envoyée à Soleil Vert', '---------- Forwarded message ---------\nVotre candidature a été envoyée à Soleil Vert');
  into('12-12', 'LinkedIn <messages-noreply@linkedin.com>', 'You appeared in 9 searches this week', 'See who is looking at your profile.');

  // day null: the mail shows that there was an application, but not on which day. doubt: "sure" would be too much.
  const found = [
    { company: 'Blue Lantern', role: 'Data Engineer', day: '2026-12-01', status: 'interview' },
    { company: 'Blue Lantern', role: 'Développeur Web', day: '2026-12-20', status: 'sent' },
    { company: 'Orange Kite', role: 'Data Analyst', day: '2026-12-02', status: 'refused' },
    { company: 'Clair Rivage', role: '', day: '2026-12-04', status: 'sent' },
    { company: 'Old Mill Foods', role: 'Business Intelligence', day: '2026-12-06', status: 'answered' },
    { company: 'Moulin Bleu', role: 'Analyste de données', day: '2026-12-07', status: 'refused' },
    { company: 'Pine Pixel', role: '', day: '2026-12-08', status: 'sent', doubt: true },
    { company: 'Petit Port', role: '', day: '2026-12-08', status: 'sent', doubt: true },
    { company: 'Jardin Secret', role: '', day: null, status: 'sent', doubt: true },
    { company: 'Univ Demo', role: '', day: '2026-12-11', status: 'sent', doubt: true },
    { company: 'Copper Owl', role: 'Machine Learning', day: '2026-12-03', status: 'sent' },
    { company: 'Vent du Nord', role: 'Stagiaire Data', day: '2026-12-03', status: 'answered', doubt: true },
    { company: 'Lemon Street Games', role: 'Python Developer', day: '2026-12-04', status: 'sent' },
    { company: 'Papier Volant', role: 'Développeur Web', day: '2026-12-06', status: 'sent' },
    { company: 'Silver Fern Analytics', role: 'Data Engineer', day: '2026-12-07', status: 'answered', doubt: true },
    { company: 'Tiny Glacier', role: 'Data Engineer', day: '2026-12-08', status: 'accepted', doubt: true },
    { company: 'North Window Energy', role: 'Cloud', day: '2026-12-09', status: 'sent' },
    { company: 'Cerf-Volant', role: 'Stagiaire BI', day: '2026-12-10', status: 'sent' },
    { company: 'Hidden Orchard', role: 'Data Engineer', day: '2026-12-11', status: 'interview' },
    { company: 'Kind Giant Toys', role: 'Marketing', day: null, status: 'refused', doubt: true },
  ];
  return { messages, found, returned: 1 };
}

// ---------- The second mailbox, kept aside ----------

function second() {
  const { messages, out, into } = box();
  const linkedin = 'LinkedIn <jobs-noreply@linkedin.com>';

  out('11-02', 'Recrutement <recrutement@brise-marine.example>', 'Stage PFE 2027 – Ingénieur DevOps', "Bonjour Madame, Monsieur,\n\nVotre offre de stage Ingénieur DevOps a retenu toute mon attention. Je me permets donc de vous transmettre mon curriculum vitae ainsi qu'une lettre de motivation.\n\nJe reste à votre disposition pour un entretien.\n\nSam Rivers", { thread: 's1', attachments: ['Curriculum_Vitae.pdf', 'LM.pdf'] });
  into('11-05', 'Brise Marine <recrutement@brise-marine.example>', 'RE: Stage PFE 2027 – Ingénieur DevOps', "Bonjour,\n\nNous vous remercions de l'intérêt porté à notre société. Après examen, votre candidature n'a malheureusement pas été retenue.\n\nCordialement\n\n-----Message d'origine-----\nDe : Sam Rivers", { thread: 's1' });
  out('11-03', 'Thomas Berg <t.berg@stonebridge-labs.example>', 'Internship from February 2027', 'Dear Mr. Berg,\n\nI am a fifth-year engineering student looking for a six-month internship in machine learning. I came across Stonebridge Labs through your talk, and I would love to join your team. I have attached my CV.\n\nKind regards,\nSam Rivers', { thread: 's2', attachments: ['SamRivers_CV_EN.pdf'] });
  into('11-04', 'Thomas Berg <t.berg@stonebridge-labs.example>', 'Re: Internship from February 2027', 'Hi Sam,\n\nThanks for reaching out, your background looks interesting. Are you free for a 30 minute call on Thursday so we can talk about the internship?\n\nThomas', { thread: 's2' });
  out('11-04T12:00:00', 'Thomas Berg <t.berg@stonebridge-labs.example>', 'Re: Internship from February 2027', 'Hi Thomas,\n\nThursday works for me. Here is my CV again.\n\nSam', { thread: 's2', attachments: ['SamRivers_CV_EN.pdf'] });
  out('11-06', 'jobs@velvetcompass.example', 'Applying for Backend Developer Intern', 'Hello,\n\nPlease consider my application for the Backend Developer Intern position. CV and cover letter attached.\n\nThank you,\nSam', { attachments: ['resume.pdf', 'cover-letter.pdf'] });
  into('11-06T10:03:00', 'Velvet Compass <jobs@velvetcompass.example>', 'We got your application', 'Hello,\n\nWe confirm that we got your application. Only shortlisted candidates will be contacted. If you have not heard from us within 30 days, your application was unfortunately not selected.');
  out('11-09', 'contact@atelierdusud.example', "Recherche d'un stage", "Bonjour,\n\nJe me permets de vous contacter car je recherche un stage de développeur au sein de l'Atelier du Sud. Vous trouverez mon CV en pièce jointe.\n\nBien cordialement,\nSam Rivers", { attachments: ['CV-Rivers.docx'] });
  out('11-20', 'contact@atelierdusud.example', 'Suite à ma candidature du 9 novembre', 'Bonjour,\n\nSans nouvelles de votre part, je me permets de vous relancer au sujet de ma candidature. Je vous remets mon CV.\n\nSam Rivers', { attachments: ['CV-Rivers.docx'] });
  out('11-10', 'rh@fontaine-claire.example', 'Candidature', 'Bonjour, veuillez trouver ci-joint ma candidature pour le stage "Assistant data" publié sur votre site. Cordialement, Sam Rivers', { thread: 's6', attachments: ['dossier_Sam_Rivers.pdf'] });
  into('11-10T10:01:00', 'postmaster@fontaine-claire.example', 'Undeliverable: Candidature', 'Delivery has failed to these recipients: rh@fontaine-claire.example. The mailbox is full.', { thread: 's6' });
  out('11-11', 'recrutement@fontaine-claire.example', 'Candidature', 'Bonjour, veuillez trouver ci-joint ma candidature pour le stage "Assistant data" publié sur votre site. Cordialement, Sam Rivers', { attachments: ['CV_Sam_Rivers.pdf'] });
  out('11-12', 'hr@marblesparrow.example', 'Your internship offer', 'Hello,\n\nCould you tell me if the internship is still open and if it is paid?\n\nThanks,\nSam');
  out('11-13', 'cabinet@duval-conseil.example', 'Candidature stage chez Lune Rousse', 'Bonjour,\n\nVotre cabinet recrute pour Lune Rousse. Je souhaite postuler au stage de contrôleur de gestion. CV joint.\n\nSam Rivers', { attachments: CV });

  into('11-03', linkedin, 'Sam, your application was sent to Salt and Signal', 'Your application was sent to Salt and Signal\n\nCloud Engineer Intern\nSalt and Signal\nRemote');
  into('11-19', 'Salt and Signal Talent Team <talent@saltandsignal.example>', 'Your application for Cloud Engineer Intern', "Hi Sam,\n\nThank you for taking the time to apply. We've had a very high number of applicants and on this occasion we won't be progressing with your application.\n\nThe Talent Team");
  into('11-04', linkedin, 'Votre candidature a été envoyée à Groupe Horizon Bleu', 'Votre candidature a été envoyée à Groupe Horizon Bleu\n\nStage - Analyste cybersécurité (H/F)\nGroupe Horizon Bleu\nCasablanca');
  into('11-05', 'Indeed Apply <indeedapply@indeed.com>', 'Indeed Application: Junior QA Tester (Internship)', 'Application submitted\nJunior QA Tester (Internship)\nQuiet Harbor - Tangier\nThe following items were sent to Quiet Harbor. Good luck!\nApplication\nResume');
  into('11-24', 'Quiet Harbor (via Indeed) <employer-x1@indeedemail.com>', 'An update from Quiet Harbor', 'Hi Sam,\n\nThank you for applying to the Junior QA Tester (Internship) position at Quiet Harbor. Unfortunately, Quiet Harbor has moved to the next step in their hiring process, and your application was not selected at this time.');
  into('11-07', 'Workable <noreply@candidates.workablemail.com>', 'Thanks for applying to Clay Lighthouse', 'Clay Lighthouse\n\nYour application for the Data Governance Intern job was submitted successfully.\n\nHere is a copy of your application data for safekeeping.');
  into('11-08', 'Ashby <no-reply@ashbyhq.com>', 'Thanks for applying to Honest Pepper!', 'Hi Sam, thank you for your interest in joining Honest Pepper. We wanted to let you know we received your application for Product Intern, and we are delighted that you would consider joining our team.');
  into('11-11', 'Recrutement Rive Gauche Média <no-reply@rivegauche-media.example>', 'Confirmation de votre candidature', "Bonjour Sam Rivers,\n\nVotre candidature à l'offre « Stage - Monteur vidéo » a bien été enregistrée. Si votre profil correspond, vous serez convié à un entretien.\n\nL'équipe Rive Gauche Média");
  into('11-12', 'Taleez <notification@taleez.com>', 'Votre candidature chez Jardin des Toits', 'Bonjour Sam,\n\nMerci pour votre candidature au poste de Stagiaire communication chez Jardin des Toits !');
  into('11-13', 'Bright Pebble Careers <bright.pebble@myworkday.com>', 'Thank you for your application', "Dear Sam,\n\nThank you for submitting your application to Bright Pebble for the position of 2027 Summer Analyst Intern. If your qualifications match, a recruiter will contact you for a phone screen.");
  into('11-25', 'Bright Pebble Careers <bright.pebble@myworkday.com>', 'Interview confirmation', 'Dear Sam,\n\nYour interview for the 2027 Summer Analyst Intern position is scheduled for 1 December at 15:00.');
  into('11-16', 'no-reply@marocstages-demo.example', 'Candidature envoyée', "Bonjour Sam,\n\nVous avez postulé à l'offre Stagiaire comptable de la société Dar Zitoun. Votre CV a été transmis au recruteur.");
  into('11-17', 'Winter Fox Outdoor <people@winterfox.example>', 'Thank you for your time', 'Hi Sam,\n\nThank you for your time last week and for your application. We were impressed, but we have offered the internship to another applicant.\n\nWinter Fox Outdoor');
  into('11-18', 'Yellow Door Schools <jobs@yellowdoor.example>', 'About your application', 'Hello Sam,\n\nThis position has been put on hold for now. We are keeping your application and will let you know.\n\nYellow Door Schools');
  into('11-23', 'Groupe Horizon Bleu <recrutement@horizonbleu.example>', 'Votre candidature - Analyste cybersécurité', 'Bonjour,\n\nVotre candidature a retenu notre attention. Pourriez-vous nous communiquer vos disponibilités pour un entretien téléphonique la semaine prochaine ?');

  into('11-01', 'Glassdoor Jobs <noreply@glassdoor.com>', 'Marble Sparrow is hiring for Data Intern. Apply now.', 'New jobs for you. Data Intern, Marble Sparrow. Easy Apply.');
  into('11-02', 'HelloWork <alerte@hellowork.com>', 'Sam, 8 offres correspondent à votre profil', 'Des recruteurs attendent votre candidature. Stage développeur chez Soleil Vert. Postuler.');
  into('11-03', 'JobTeaser <no-reply@jobteaser.com>', 'Forum des stages : inscrivez-vous', 'Rencontrez 50 entreprises. Préparez votre CV et votre candidature.');
  into('11-04', 'Career Coach <coach@coach-demo.example>', 'Why your application was rejected', 'Most applications are rejected in 6 seconds. We regret to inform you that a bad resume is the reason. Buy my course. Unsubscribe.');
  into('11-05', 'Indeed <no-reply@indeed.com>', 'Vous avez commencé une candidature', 'Terminez votre candidature pour Assistant paie chez Soleil Vert. Elle ne sera envoyée que lorsque vous aurez terminé.');
  into('11-06', 'Bourses <noreply@bourses.example>', 'Votre candidature à la bourse de mobilité', 'Nous avons bien reçu votre candidature à la bourse de mobilité internationale.');
  into('11-06', 'Housing <residence@crous-demo.example>', 'Application received', 'We have received your application for a student room.');
  into('11-07', 'Bank <cards@bank.example>', 'Your credit card application', 'Thank you for applying for the Student Card. Your application has been received.');
  into('11-08', 'Theo <theo.bernard@gmail.example>', 'Re: stage', 'Yo, how is your application to Stonebridge going? I got an interview at Golden Teapot!');
  into('11-09', 'LinkedIn <updates-noreply@linkedin.com>', 'Congratulate Lina on her new internship', 'Lina started a new position as Data Intern at Golden Teapot.');
  into('11-10', 'Recruiter <noah@searchfirm-demo.example>', 'Internship opportunity at Golden Teapot', 'Hi Sam, your profile is a great match for an internship at Golden Teapot. Would you be available for a call? If you are interested, send me your CV.');
  into('11-11', 'Meetup <info@meetup-demo.example>', 'Your interview prep workshop is confirmed', 'Your place in the workshop "Pass your internship interview" is confirmed.');
  into('11-12', 'Marble Sparrow <hr@marblesparrow.example>', 'Re: Your internship offer', 'Hello Sam, the internship is still open and it is paid. You can apply on our website.');
  into('11-13', 'Prof. Lang <lang@univ-nord.example>', 'Lettre de recommandation', 'Bonjour Sam, voici la lettre pour votre candidature. Bonne chance.');
  into('11-14', 'App <hello@fitapp.example>', 'Votre application a été mise à jour', "Merci d'utiliser notre application. Votre application a bien été mise à jour.");
  into('11-15', 'Newsletter Data <news@data-demo.example>', 'The internship issue', 'Thank you for reading. How to follow up on your application, and how to answer a refusal.');
  into('11-16', 'Conference <chairs@conf-demo.example>', 'Submission received', 'Your paper submission has been received. Notification in March.');
  into('11-17', 'Shop <orders@shop.example>', 'Votre commande a bien été envoyée', 'Votre commande a été envoyée à Sam Rivers.');
  into('11-18', 'Family <mum@family.example>', 'Alors ?', 'Alors, ils ont répondu pour ton stage ?');
  into('11-19', 'Newsletter <hello@welcometothejungle.com>', 'Comment réussir votre entretien chez une startup', 'Nous vous proposons un entretien type avec ses réponses.');
  out('11-05', 'mum@family.example', 'Re: Alors ?', "J'ai postulé chez Brise Marine et chez Stonebridge, j'attends. Bisous");
  out('11-07', 'theo.bernard@gmail.example', 'Re: stage', "Je t'envoie mon CV et ma lettre comme modèle pour ta candidature.", { attachments: CV });
  out('11-13', 'lang@univ-nord.example', 'Demande de lettre de recommandation', 'Bonjour Monsieur,\n\nPourriez-vous écrire une lettre de recommandation pour ma candidature chez Stonebridge Labs ? Je vous joins mon CV.\n\nMerci,\nSam', { attachments: CV });
  out('11-14', 'scolarite@univ-nord.example', 'Attestation de scolarité', "Bonjour,\n\nJ'ai besoin d'une attestation de scolarité pour mon dossier de stage.\n\nSam");
  out('11-15', 'support@fitapp.example', 'Problem with your application', 'Hello, your application crashes on my phone.\n\nSam');
  out('11-16', 'residence@crous-demo.example', 'Student room', 'Hello, I would like to apply for a student room. Documents attached.\n\nSam', { attachments: ['id.pdf'] });
  out('11-17', 'people@winterfox.example', 'Re: Thank you for your time', 'Hello,\n\nThank you for letting me know.\n\nSam', { attachments: [] });

  const found = [
    { company: 'Brise Marine', role: 'Ingénieur DevOps', day: '2026-11-02', status: 'refused' },
    { company: 'Stonebridge Labs', role: '', day: '2026-11-03', status: 'interview' },
    { company: 'Velvet Compass', role: 'Backend Developer', day: '2026-11-06', status: 'sent' },
    { company: 'Atelier du Sud', role: '', day: '2026-11-09', status: 'sent' },
    { company: 'Fontaine Claire', role: 'Assistant data', day: '2026-11-11', status: 'sent' },
    { company: 'Lune Rousse', role: 'contrôleur de gestion', day: '2026-11-13', status: 'sent', doubt: true },
    { company: 'Salt and Signal', role: 'Cloud Engineer', day: '2026-11-03', status: 'refused' },
    { company: 'Groupe Horizon Bleu', role: 'Analyste cybersécurité', day: '2026-11-04', status: 'interview' },
    { company: 'Quiet Harbor', role: 'Junior QA Tester', day: '2026-11-05', status: 'refused' },
    { company: 'Clay Lighthouse', role: 'Data Governance', day: '2026-11-07', status: 'sent' },
    { company: 'Honest Pepper', role: 'Product Intern', day: '2026-11-08', status: 'sent' },
    { company: 'Rive Gauche Média', role: 'Monteur vidéo', day: '2026-11-11', status: 'sent' },
    { company: 'Jardin des Toits', role: 'Stagiaire communication', day: '2026-11-12', status: 'sent' },
    { company: 'Bright Pebble', role: 'Summer Analyst', day: '2026-11-13', status: 'interview' },
    { company: 'Dar Zitoun', role: 'Stagiaire comptable', day: '2026-11-16', status: 'sent' },
    { company: 'Winter Fox Outdoor', role: '', day: null, status: 'refused', doubt: true },
    { company: 'Yellow Door Schools', role: '', day: null, status: 'answered', doubt: true },
  ];
  return { messages, found, returned: 1 };
}

// ---------- The same messages as real email files ----------

const crlf = (text) => text.replace(/\r?\n/g, '\r\n');
const wrap = (text) => text.replace(/.{1,76}/g, '$&\r\n').trimEnd();
const word = (text, style) => (/^[\x20-\x7e]*$/.test(text) ? text : style % 2
  ? `=?UTF-8?B?${Buffer.from(text).toString('base64')}?=`
  : `=?iso-8859-1?Q?${[...Buffer.from(text.replace(/[–’«»]/g, '-'), 'latin1')].map((byte) => (byte === 32 ? '_' : /[A-Za-z0-9]/.test(String.fromCharCode(byte)) ? String.fromCharCode(byte) : `=${byte.toString(16).toUpperCase().padStart(2, '0')}`)).join('')}?=`);
const address = (text, style) => text.replace(/^([^<]+) </, (all, name) => `${word(name, style)} <`);
const quoted = (text) => crlf(text).split('\r\n').map((line) => {
  const bytes = [...Buffer.from(line)].map((byte) => (byte === 61 || byte > 126 || byte < 32 ? `=${byte.toString(16).toUpperCase().padStart(2, '0')}` : String.fromCharCode(byte)));
  const lines = [''];
  for (const one of bytes) { if (lines.at(-1).length + one.length > 74) lines.push(''); lines[lines.length - 1] += one; }
  return lines.join('=\r\n');
}).join('\r\n');

// One message as a mail program would write it. "style" changes the encodings, so that all of them are used.
function toEml(message, style = 0) {
  const { id, threadId, date, from, to, subject, text, html, attachments, sent, labels = [] } = message;
  const kind = html ? 'html' : 'plain';
  const body = html || text;
  const latin = style % 3 === 2 && /^[\x00-\xff]*$/.test(body);
  const part = style % 3 === 1
    ? [`Content-Type: text/${kind}; charset="UTF-8"`, 'Content-Transfer-Encoding: quoted-printable', '', quoted(body)]
    : [`Content-Type: text/${kind}; charset=${latin ? 'ISO-8859-1' : 'utf-8'}`, 'Content-Transfer-Encoding: base64', '', wrap(Buffer.from(crlf(body), latin ? 'latin1' : 'utf8').toString('base64'))];
  const head = [
    `X-GM-THRID: ${threadId}`, `X-Gmail-Labels: ${word([...(sent && !labels.length ? ['Messages envoyés'] : labels.length ? labels : ['Boîte de réception']), 'Ouvert'].join(','), 1)}`,
    `Message-ID: <${id}@mail.example>`, `Date: ${new Date(`${date}Z`).toUTCString().replace('GMT', '+0000')}`,
    `From: ${address(from, style)}`, `To: ${address(to, style)}`, `Subject: ${word(subject, style).replace(/ (?=\S+$)/, '\r\n ')}`, 'MIME-Version: 1.0',
  ];
  if (!attachments.length) return [...head, ...part, ''].join('\r\n');
  const files = attachments.flatMap((name) => ['--edge', `Content-Type: application/pdf; name="${word(name, 1)}"`, `Content-Disposition: attachment;\r\n filename="${name}"`, 'Content-Transfer-Encoding: base64', '', wrap(Buffer.alloc(3000, name).toString('base64'))]);
  return [...head, 'Content-Type: multipart/mixed; boundary="edge"', '', '--edge', ...part, ...files, '--edge--', ''].join('\r\n');
}

const toMbox = (messages) => messages.map((message, index) => `From ${message.id}@xxx Thu Dec 31 10:00:00 +0000 2026\r\n${toEml(message, index).replace(/^(>*From )/gm, '>$1')}\r\n`).join('');

module.exports = { ME, first, second, toEml, toMbox };
