'use client';
import React from 'react';

export function ProductSkeleton() {
  return (
    <article className="product-card skeleton">
      <div className="product-image-wrapper">
        <div className="skeleton-image" />
      </div>
      <div className="product-info">
        <div className="skeleton-text short" />
        <div className="skeleton-text medium" />
        <div className="skeleton-text short" />
        <div className="skeleton-text short" />
        <div className="skeleton-button" />
      </div>
    </article>
  );
}