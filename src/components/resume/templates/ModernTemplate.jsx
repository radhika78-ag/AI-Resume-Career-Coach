import React from 'react';
import { Mail, Phone, MapPin, Globe, Github } from 'lucide-react';

export default function ModernTemplate({ resume }) {
  const { personal = {}, summary, education = [], experience = [], internships = [], technicalSkills = [], softSkills = [], projects = [], certifications = [], achievements = [], additionalInfo } = resume;

  return (
    <div className="bg-white text-[#30232B] text-[12px] leading-relaxed p-6 sm:p-8 min-h-[760px] flex flex-col gap-5 font-sans">
      {/* Header with subtle pink accent bar */}
      <div className="border-l-4 border-[#D65D8B] pl-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#49243B] tracking-tight">
            {personal.fullName || 'Your Name'}
          </h1>
          <p className="text-xs font-semibold text-[#D65D8B] uppercase tracking-wider mt-0.5">
            {personal.title || 'Target Role'}
          </p>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-[#887783]">
          {personal.email && (
            <span className="inline-flex items-center gap-1"><Mail className="w-3 h-3 text-[#D65D8B]" />{personal.email}</span>
          )}
          {personal.phone && (
            <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3 text-[#D65D8B]" />{personal.phone}</span>
          )}
          {personal.location && (
            <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3 text-[#D65D8B]" />{personal.location}</span>
          )}
          {personal.linkedin && (
            <span className="inline-flex items-center gap-1"><Globe className="w-3 h-3 text-[#D65D8B]" />{personal.linkedin}</span>
          )}
          {personal.github && (
            <span className="inline-flex items-center gap-1"><Github className="w-3 h-3 text-[#D65D8B]" />{personal.github}</span>
          )}
        </div>
      </div>

      {summary && (
        <section>
          <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A83F70] border-b border-[#F1DDE5] pb-1 mb-2">
            Professional Summary
          </h2>
          <p className="text-[#30232B]">{summary}</p>
        </section>
      )}

      <div className="grid sm:grid-cols-12 gap-5">
        <div className="sm:col-span-8 space-y-4">
          {experience.length > 0 && (
            <section>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A83F70] border-b border-[#F1DDE5] pb-1 mb-2">
                Work Experience
              </h2>
              <div className="space-y-2.5">
                {experience.map((item) => (
                  <div key={item.id}>
                    <div className="flex justify-between font-bold text-[#49243B]">
                      <span>{item.role} — {item.company}</span>
                      <span className="text-[10.5px] font-medium text-[#887783]">{item.duration}</span>
                    </div>
                    <p className="text-[11px] text-[#30232B]/90 mt-0.5">{item.description}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {internships.length > 0 && (
            <section>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A83F70] border-b border-[#F1DDE5] pb-1 mb-2">
                Internships
              </h2>
              <div className="space-y-2.5">
                {internships.map((item) => (
                  <div key={item.id}>
                    <div className="flex flex-wrap justify-between gap-1 font-bold text-[#49243B]">
                      <span>{item.role} · {item.company}</span>
                      <span className="text-[10.5px] font-medium text-[#887783]">{item.duration}</span>
                    </div>
                    <p className="text-[11px] text-[#30232B]/90 mt-0.5">{item.description}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {projects.length > 0 && (
            <section>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A83F70] border-b border-[#F1DDE5] pb-1 mb-2">
                Projects
              </h2>
              <div className="space-y-2.5">
                {projects.map((p) => (
                  <div key={p.id}>
                    <div className="flex flex-wrap justify-between gap-1">
                      <span className="font-bold text-[#49243B]">{p.name}</span>
                      <span className="text-[10px] font-semibold text-[#D65D8B]">{p.tech}</span>
                    </div>
                    {p.link && <div className="text-[10px] text-[#887783]">{p.link}</div>}
                    <p className="text-[11px] text-[#30232B]/90 mt-0.5">{p.description}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {achievements.length > 0 && (
            <section>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A83F70] border-b border-[#F1DDE5] pb-1 mb-2">
                Achievements
              </h2>
              <ul className="list-disc pl-4 space-y-1 text-[11px]">
                {achievements.filter(Boolean).map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="sm:col-span-4 space-y-4">
          {education.length > 0 && (
            <section className="p-3 rounded-xl bg-[#FFF5F8] border border-[#F1DDE5]">
              <h2 className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#A83F70] mb-2">
                Education
              </h2>
              <div className="space-y-2.5">
                {education.map((edu) => (
                  <div key={edu.id}>
                    <div className="font-bold text-[11.5px] text-[#49243B]">{edu.degree}</div>
                    <div className="text-[10.5px] text-[#887783]">{edu.institution}</div>
                    <div className="text-[10px] font-semibold text-[#D65D8B] mt-0.5">
                      {edu.year} {edu.score ? `· ${edu.score}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {technicalSkills.length > 0 && (
            <section>
              <h2 className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#A83F70] border-b border-[#F1DDE5] pb-1 mb-2">
                Technical Skills
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {technicalSkills.map((s) => (
                  <span
                    key={s}
                    className="px-2 py-0.5 rounded bg-[#FCE7EF] text-[#A83F70] text-[10px] font-semibold"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </section>
          )}

          {softSkills.length > 0 && (
            <section>
              <h2 className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#A83F70] border-b border-[#F1DDE5] pb-1 mb-2">
                Soft Skills
              </h2>
              <ul className="text-[11px] space-y-0.5 text-[#30232B]">
                {softSkills.map((s) => <li key={s}>• {s}</li>)}
              </ul>
            </section>
          )}

          {certifications.length > 0 && (
            <section>
              <h2 className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#A83F70] border-b border-[#F1DDE5] pb-1 mb-2">
                Certifications
              </h2>
              <div className="space-y-1.5 text-[10.5px]">
                {certifications.map((c) => (
                  <div key={c.id}>
                    <div className="font-bold text-[#49243B]">{c.name}</div>
                    <div className="text-[#887783]">{c.issuer} ({c.year})</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {additionalInfo && (
            <section>
              <h2 className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#A83F70] border-b border-[#F1DDE5] pb-1 mb-2">
                Additional Info
              </h2>
              <p className="text-[10.5px] text-[#887783]">{additionalInfo}</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
