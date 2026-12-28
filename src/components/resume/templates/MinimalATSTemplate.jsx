import React from 'react';

export default function MinimalATSTemplate({ resume }) {
  const { personal = {}, summary, education = [], experience = [], internships = [], technicalSkills = [], softSkills = [], projects = [], certifications = [], achievements = [], additionalInfo } = resume;

  const SectionTitle = ({ children }) => (
    <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#1F1A1D] border-b border-[#30232B]/40 pb-0.5 mb-2">
      {children}
    </h2>
  );

  return (
    <div className="bg-white text-[#1F1A1D] text-[12px] leading-relaxed p-6 sm:p-8 min-h-[760px] space-y-4 font-sans">
      {/* Clean centered ATS header */}
      <div className="text-center border-b-2 border-[#1F1A1D] pb-3">
        <h1 className="text-2xl font-bold tracking-tight text-[#1F1A1D]">
          {personal.fullName || 'Your Name'}
        </h1>
        <p className="text-xs font-medium text-[#55474F] mt-0.5">{personal.title}</p>
        <p className="text-[10.5px] text-[#55474F] mt-1">
          {[personal.location, personal.phone, personal.email, personal.linkedin, personal.github]
            .filter(Boolean)
            .join('  |  ')}
        </p>
      </div>

      {summary && (
        <section>
          <SectionTitle>Summary</SectionTitle>
          <p className="text-[11.5px]">{summary}</p>
        </section>
      )}

      {education.length > 0 && (
        <section>
          <SectionTitle>Education</SectionTitle>
          <div className="space-y-1.5">
            {education.map((edu) => (
              <div key={edu.id} className="flex flex-wrap justify-between gap-2 text-[11.5px]">
                <div>
                  <span className="font-bold">{edu.institution}</span> — {edu.degree}
                  {edu.score && <span className="text-[#55474F]"> ({edu.score})</span>}
                </div>
                <span className="font-medium text-[#55474F]">{edu.year}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {(technicalSkills.length > 0 || softSkills.length > 0) && (
        <section>
          <SectionTitle>Skills</SectionTitle>
          <div className="text-[11.5px] space-y-1">
            {technicalSkills.length > 0 && (
              <p><span className="font-bold">Technical:</span> {technicalSkills.join(', ')}</p>
            )}
            {softSkills.length > 0 && (
              <p><span className="font-bold">Soft Skills:</span> {softSkills.join(', ')}</p>
            )}
          </div>
        </section>
      )}

      {(experience.length > 0 || internships.length > 0) && (
        <section>
          <SectionTitle>Experience &amp; Internships</SectionTitle>
          <div className="space-y-2">
            {[...experience, ...internships].map((item) => (
              <div key={item.id}>
                <div className="flex flex-wrap justify-between gap-1 text-[11.5px]">
                  <span className="font-bold">{item.role}, {item.company}</span>
                  <span className="text-[#55474F]">{item.duration}</span>
                </div>
                <p className="text-[11px] mt-0.5">{item.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {projects.length > 0 && (
        <section>
          <SectionTitle>Projects</SectionTitle>
          <div className="space-y-2">
            {projects.map((p) => (
              <div key={p.id}>
                <div className="flex flex-wrap justify-between gap-1 text-[11.5px]">
                  <span className="font-bold">{p.name}</span>
                  <span className="text-[10.5px] italic text-[#55474F]">{p.tech}</span>
                </div>
                <p className="text-[11px] mt-0.5">{p.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {certifications.length > 0 && (
        <section>
          <SectionTitle>Certifications</SectionTitle>
          <ul className="list-disc pl-4 text-[11px] space-y-0.5">
            {certifications.map((c) => (
              <li key={c.id}><span className="font-semibold">{c.name}</span> — {c.issuer} ({c.year})</li>
            ))}
          </ul>
        </section>
      )}

      {achievements.length > 0 && (
        <section>
          <SectionTitle>Achievements</SectionTitle>
          <ul className="list-disc pl-4 text-[11px] space-y-0.5">
            {achievements.filter(Boolean).map((a, i) => <li key={i}>{a}</li>)}
          </ul>
        </section>
      )}

      {additionalInfo && (
        <section>
          <SectionTitle>Additional Information</SectionTitle>
          <p className="text-[11px]">{additionalInfo}</p>
        </section>
      )}
    </div>
  );
}
