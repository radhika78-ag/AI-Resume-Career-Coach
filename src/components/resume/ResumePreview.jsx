import React from 'react';
import ModernTemplate from './templates/ModernTemplate';
import MinimalATSTemplate from './templates/MinimalATSTemplate';
import ExecutiveTemplate from './templates/ExecutiveTemplate';

export default function ResumePreview({ resume }) {
  const renderTemplate = () => {
    switch (resume.template) {
      case 'minimal':
        return <MinimalATSTemplate resume={resume} />;
      case 'executive':
        return <ExecutiveTemplate resume={resume} />;
      case 'modern':
      default:
        return <ModernTemplate resume={resume} />;
    }
  };

  return (
    <div className="print-only-area rounded-[16px] border border-brand-border bg-white shadow-card overflow-hidden">
      {renderTemplate()}
    </div>
  );
}
