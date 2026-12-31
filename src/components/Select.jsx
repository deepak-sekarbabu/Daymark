import { ChevronDown } from 'lucide-react';

export default function Select({ className = '', wrapperClassName = '', children, ...props }) {
  return (
    <div className={`relative ${wrapperClassName}`}>
      <select {...props} className={`input appearance-none pr-10 ${className}`}>
        {children}
      </select>
      <ChevronDown
        size={18}
        strokeWidth={2.4}
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-soft"
      />
    </div>
  );
}
