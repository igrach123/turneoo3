import { Link } from 'react-router-dom';
import { Trophy, Github, Twitter, MessageCircle } from 'lucide-react';

export function Footer() {
  return (
    <footer className="bg-[var(--color-bg-secondary)] border-t border-[var(--color-border-default)] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
                <Trophy className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-[var(--color-text-primary)]">
                Turneo
              </span>
            </Link>
            <p className="mt-4 text-sm text-[var(--color-text-secondary)]">
              Create. Compete. Conquer. The ultimate esports tournament platform.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider">
              Platform
            </h4>
            <ul className="mt-4 space-y-2">
              <li><Link to="/browse" className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Browse Tournaments</Link></li>
              <li><Link to="/create" className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Create Tournament</Link></li>
              <li><Link to="/org" className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Organizations</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider">
              Resources
            </h4>
            <ul className="mt-4 space-y-2">
              <li><a href="#" className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Help Center</a></li>
              <li><a href="#" className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">API Documentation</a></li>
              <li><a href="#" className="text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">Status</a></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider">
              Connect
            </h4>
            <div className="mt-4 flex gap-4">
              <a href="#" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
                <Twitter className="w-5 h-5" />
              </a>
              <a href="#" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
                <MessageCircle className="w-5 h-5" />
              </a>
              <a href="#" className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
                <Github className="w-5 h-5" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-[var(--color-border-default)] flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-sm text-[var(--color-text-muted)]">
            © 2026 Turneo. All rights reserved.
          </p>
          <div className="flex gap-6">
            <a href="#" className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]">Privacy Policy</a>
            <a href="#" className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]">Terms of Service</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
