import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

const JoinSubmitted = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="rounded-2xl bg-white/10 backdrop-blur-lg border border-white/20 p-8 text-white max-w-md w-full text-center"
      >
        <h1 className="text-2xl md:text-3xl font-bold mb-4">Thank you for your submission.</h1>
        <p className="text-white/80 mb-6">We will review your entries within 48 hours and get back to you via email.</p>
        <Link
          to="/"
          className="bg-gradient-to-r from-purple-500 to-blue-500 text-white px-6 py-2 rounded-lg hover:from-purple-600 hover:to-blue-600 transition-all duration-200"
        >
          Back to Home
        </Link>
      </motion.div>
    </div>
  );
};

export default JoinSubmitted;