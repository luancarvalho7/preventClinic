import React from 'react';

export default function PageHeader() {
  return (
    <div className="bg-slate-100 border-b border-gray-100">
      <div className="max-w-2xl mx-auto px-0 py-0 flex items-center justify-between">
        <h1 className="text-lg md:text-xl font-bold text-[#272A75] font-funnel tracking-tight">
          Raio-X Financeiro
        </h1>
        <img
          src="https://i.imgur.com/VgKieIp.png"
          alt="Atom Consultoria"
          className="h-[90px] w-[140px] object-contain"
        />
      </div>
    </div>
  );
}
