'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Slide {
  id: string;
  image: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
}

const SLIDES: Slide[] = [
  {
    id: '1',
    image: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1920&q=80',
    title: 'New Season Collection',
    subtitle: 'Discover the latest trends in fashion & lifestyle',
    ctaText: 'Shop Now',
    ctaLink: '/products?category=fashion',
  },
  {
    id: '2',
    image: 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?w=1920&q=80',
    title: 'Tech Essentials',
    subtitle: 'Upgrade your setup with cutting-edge electronics',
    ctaText: 'Explore Tech',
    ctaLink: '/products?category=electronics',
  },
  {
    id: '3',
    image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1920&q=80',
    title: 'Home Makeover',
    subtitle: 'Transform your space with curated home decor',
    ctaText: 'View Collection',
    ctaLink: '/products?category=home-kitchen',
  },
];

export function HeroSlider() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % SLIDES.length);
  }, []);

  const prevSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  }, []);

  useEffect(() => {
    if (isHovered) return;
    const interval = setInterval(nextSlide, 5000);
    return () => clearInterval(interval);
  }, [isHovered, nextSlide]);

  return (
    <section className="hero-slider" onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)} aria-label="Hero slider">
      <div className="slider-track" role="region" aria-roledescription="carousel">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="slide"
            style={{ backgroundImage: `url(${SLIDES[currentIndex].image})` }}
            role="group"
            aria-roledescription="slide"
            aria-label={`Slide ${currentIndex + 1} of ${SLIDES.length}`}
          >
            <div className="slide-overlay" />
            <div className="slide-content">
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.5 }}
                className="slide-text"
              >
                <h1>{SLIDES[currentIndex].title}</h1>
                <p>{SLIDES[currentIndex].subtitle}</p>
                <a href={SLIDES[currentIndex].ctaLink} className="slide-cta">
                  {SLIDES[currentIndex].ctaText}
                  <ChevronRight size={18} />
                </a>
              </motion.div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Navigation Arrows */}
        <button
          onClick={prevSlide}
          className="slider-arrow prev"
          aria-label="Previous slide"
          disabled={isHovered === false && SLIDES.length <= 1}
        >
          <ChevronLeft size={28} />
        </button>
        <button
          onClick={nextSlide}
          className="slider-arrow next"
          aria-label="Next slide"
          disabled={isHovered === false && SLIDES.length <= 1}
        >
          <ChevronRight size={28} />
        </button>

        {/* Indicators */}
        <div className="slider-indicators" role="tablist" aria-label="Slide indicators">
          {SLIDES.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentIndex(index)}
              className={`slider-indicator ${index === currentIndex ? 'active' : ''}`}
              role="tab"
              aria-selected={index === currentIndex}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}