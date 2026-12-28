import React from 'react';

export default function ExecutiveTemplate({ resume }) {
  const { personal = {}, summary, education = [], experience = [], internships = [], technicalSkills = [], softSkills = [], projects = [], certifications = [], achievements = [], additionalInfo } = resume;

  return (
    <div className="bg-white text-[#30232B] text-[12px] leading-relaxed min-h-[760px] overflow-hidden font-sans">
      {/* Executive Plum Banner */}
      <div className="bg-[#49243B] text-white px-7 py-6">
        <h1 className="text-2xl font-extrabold tracking-tight text-white">
          {personal.fullName || 'Your Name'}
        </h1>
        <p className="text-xs font-semibold text-[#F5B8CC] tracking-[0.1em] uppercase mt-1">
          {personal.title || 'Target Role'}
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-white/80 mt-3 pt-3 border-t border-white/15">
          {personal.email && <span>{personal.email}</span>}
          {personal.phone && <span>{personal.phone}</span>}
          {personal.location && <span>{personal.location}</span>}
          {personal.linkedin && <span>{personal.linkedin}</span>}
          {personal.github && <span>{personal.github}</span>}
        </div>
      </div>

      <div className="p-6 sm:p-7 space-y-5">
        {summary && (
          <section className="pl-3.5 border-l-2 border-[#D65D8B]">
            <h2 className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#49243B] mb-1">
              Executive Profile
            </h2>
            <p className="text-[11.5px] text-[#30232B]">{summary}</p>
          </section>
        )}

        {(experience.length > 0 || internships.length > 0) && (
          <section>
            <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#49243B] bg-[#FCE7EF] px-2.5 py-1 rounded mb-2.5">
              Experience &amp; Internships
            </h2>
            <div className="space-y-3">
              {[...experience, ...internships].map((item) => (
                <div key={item.id} className="grid sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-3 text-[10.5px] font-semibold text-[#A83F70]">
                    {item.duration}
                  </div>
                  <div className="sm:col-span-9">
                    <div className="font-bold text-[#49243B]">{item.role} — {item.company}</div>
                    <p className="text-[11px] mt-0.5 text-[#30232B]/90">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {projects.length > 0 && (
          <section>
            <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#49243B] bg-[#FCE7EF] px-2.5 py-1 rounded mb-2.5">
              Key Projects
            </h2>
            <div className="space-y-2.5">
              {projects.map((p) => (
                <div key={p.id}>
                  <div className="flex flex-wrap justify-between gap-1">
                    <span className="font-bold text-[#49243B]">{p.name}</span>
                    <span className="text-[10.5px] font-semibold text-[#D65D8B]">{p.tech}</span>
                  </div>
                  <p className="text-[11px] mt-0.5">{p.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="grid sm:grid-cols-2 gap-5">
          {education.length > 0 && (
            <section>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#49243B] bg-[#FCE7EF] px-2.5 py-1 rounded mb-2">
                Education
              </h2>
              <div className="space-y-2">
                {education.map((edu) => (
                  <div key={edu.id}>
                    <div className="font-bold text-[11.5px] text-[#49243B]">{edu.degree}</div>
                    <div className="text-[10.5px] text-[#887783]">{edu.institution} · {edu.year}</div>
                    {edu.score && <div className="text-[10.5px] font-semibold text-[#A83F70]">{edu.score}</div>}
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="space-y-4">
            {technicalSkills.length > 0 && (
              <section>
                <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#49243B] bg-[#FCE7EF] px-2.5 py-1 rounded mb-2">
                  Core Competencies
                </h2>
                <p className="text-[11px]">{technicalSkills.join(' · ')}</p>
                {softSkills.length > 0 && (
                  <p className="text-[10.5px] text-[#887783] mt-1">{softSkills.join(' · ')}</p>
                )}
              </section>
            )}

            {certifications.length > 0 && (
              <section>
                <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#49243B] bg-[#FCE7EF] px-2.5 py-1 rounded mb-2">
                  Certifications
                </h2>
                {certifications.map((c) => (
                  <div key={c.id} className="text-[11px]">
                    <span className="font-semibold text-[#49243B]">{c.name}</span> ({c.year})
                  </div>
                ))}
              </section>
            )}
          </div>
        </div>

        {(achievements.length > 0 || additionalInfo) && (
          <section className="pt-2 border-t border-[#F1DDE5]">
            {achievements.length > 0 && (
              <ul className="list-disc pl-4 text-[11px] space-y-0.5 mb-2">
                {achievements.filter(Boolean).map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            )}
            {additionalInfo && <p className="text-[10.5px] text-[#887783]">{additionalInfo}</p>}
          </section>
        )}
      </div>
    </div>
  );
}
