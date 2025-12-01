import React from 'react';
import { Link } from 'react-router-dom';

const Footer = () => {
  return (
    <footer className="bg-black/20 backdrop-blur-md border-t border-white/10 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-start">

          {/* Platform */}
          <div className="space-y-4">
            <h3 className="text-white font-semibold">Platform</h3>
            <ul className="space-y-2">
              <li>
                <Link
                  to="/voting"
                  className="text-gray-400 hover:text-white transition-colors duration-200 text-sm"
                >
                  Voting
                </Link>
              </li>
              <li>
                <Link
                  to="/contribute"
                  className="text-gray-400 hover:text-white transition-colors duration-200 text-sm"
                >
                  Contribute
                </Link>
              </li>
              <li>
                <Link
                  to="/leaderboard"
                  className="text-gray-400 hover:text-white transition-colors duration-200 text-sm"
                >
                  Leaderboard
                </Link>
              </li>
              <li>
                <Link
                  to="/dashboard"
                  className="text-gray-400 hover:text-white transition-colors duration-200 text-sm"
                >
                  Dashboard
                </Link>
              </li>
            </ul>
          </div>

  {/* Resources */}
  <div className="space-y-4">
    <h3 className="text-white font-semibold">Resources</h3>
    <ul className="space-y-2">
      <li>
        <Link
          to="/whitepaper"
          className="text-gray-400 hover:text-white transition-colors duration-200 text-sm"
        >
          Documentation
        </Link>
      </li>
      <li>
        <Link
          to="/whitepaper"
          className="text-gray-400 hover:text-white transition-colors duration-200 text-sm"
        >
          API Reference
        </Link>
      </li>
      <li>
        <a
          href="/documents/Victim%20DAO%20Whitepaper%20(1).pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="text-gray-400 hover:text-white transition-colors duration-200 text-sm"
        >
          Whitepaper
        </a>
      </li>
      <li>
        <Link
          to="/whitepaper"
          className="text-gray-400 hover:text-white transition-colors duration-200 text-sm"
        >
          FAQ
        </Link>
      </li>
    </ul>
  </div>

  {/* Legal */}
  <div className="space-y-4">
    <h3 className="text-white font-semibold">Legal</h3>
    <ul className="space-y-2">
      <li>
        <Link
          to="/privacy"
          className="text-gray-400 hover:text-white transition-colors duration-200 text-sm"
        >
          Privacy Policy
        </Link>
      </li>
      <li>
        <Link
          to="/terms"
          className="text-gray-400 hover:text-white transition-colors duration-200 text-sm"
        >
          Terms of Service
        </Link>
      </li>
      <li>
        <Link
          to="/whitepaper"
          className="text-gray-400 hover:text-white transition-colors duration-200 text-sm"
        >
          Cookie Policy
        </Link>
      </li>
      <li>
        <Link
          to="/whitepaper"
          className="text-gray-400 hover:text-white transition-colors duration-200 text-sm"
        >
          Disclaimer
        </Link>
      </li>
    </ul>
  </div>
  <div className="space-y-4">
    <h3 className="text-white font-semibold">Contact</h3>
    <ul className="space-y-2">
      <li>
        <span className="text-gray-400 text-sm">https://t.me/VictimDAO_org</span>
      </li>
      <li>
        <span className="text-gray-400 text-sm">Info@victimdao.org</span>
      </li>
    </ul>
  </div>
        </div>

        <div className="border-t border-white/10 mt-4 pt-4">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <p className="text-gray-400 text-sm">
              © 2024 Victim DAO Platform. All rights reserved.
            </p>
            <p className="text-gray-400 text-sm mt-2 md:mt-0">
              Built with ❤️ for the decentralized future
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;