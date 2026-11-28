import React from 'react';
import {
  Anchor,
  Armchair,
  BadgeCheck,
  BedDouble,
  Briefcase,
  Building2,
  Car,
  CreditCard,
  Cross,
  Dumbbell,
  Film,
  Flag,
  Flame,
  Footprints,
  Fuel,
  Heart,
  Home,
  Landmark,
  MapPin,
  Martini,
  Plane,
  Scissors,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Target,
  TrainFront,
  Utensils,
  Wrench,
} from 'lucide-react';
import { MAP_CATEGORY_META } from '../data/clothingCatalog';
import { MarkerCategory } from '../types/game';

export function getCategoryMeta(cat: MarkerCategory) {
  return MAP_CATEGORY_META[cat] || { label: 'Location', color: '#94a3b8', defaultHours: 'Open Daily' };
}

export const MapCategorySvgIcon: React.FC<{
  category: MarkerCategory;
  className?: string;
}> = ({ category, className = 'w-4 h-4' }) => {
  switch (category) {
    case 'smartphone_store':
      return <Smartphone className={className} />;
    case 'hotel':
      return <BedDouble className={className} />;
    case 'gun_shop':
      return <Target className={className} />;
    case 'girlfriend_house':
      return <Heart className={className} />;
    case 'dealer':
      return <Briefcase className={className} />;
    case 'car_wash':
      return <Car className={className} />;
    case 'barber':
      return <Scissors className={className} />;
    case 'clothing_store':
      return <Shirt className={className} />;
    case 'shoe_store':
      return <Footprints className={className} />;
    case 'restaurant':
      return <Utensils className={className} />;
    case 'grocery_store':
      return <ShoppingBasket className={className} />;
    case 'bank':
      return <Landmark className={className} />;
    case 'hospital':
      return <Cross className={className} />;
    case 'police':
      return <BadgeCheck className={className} />;
    case 'prison':
      return <Armchair className={className} />;
    case 'garage':
      return <Wrench className={className} />;
    case 'fuel':
      return <Fuel className={className} />;
    case 'airport':
      return <Plane className={className} />;
    case 'helipad':
      return <MapPin className={className} />;
    case 'marina':
      return <Anchor className={className} />;
    case 'mission':
      return <Flag className={className} />;
    case 'house':
      return <Home className={className} />;
    case 'dealership':
      return <Car className={className} />;
    case 'gym':
      return <Dumbbell className={className} />;
    case 'cinema':
      return <Film className={className} />;
    case 'nightclub':
      return <Martini className={className} />;
    case 'atm':
      return <CreditCard className={className} />;
    case 'shop':
      return <ShoppingBag className={className} />;
    case 'office':
      return <Building2 className={className} />;
    case 'transit':
      return <TrainFront className={className} />;
    case 'fire':
      return <Flame className={className} />;
    default:
      return <MapPin className={className} />;
  }
};

export function drawMapCategoryIcon(
  ctx: CanvasRenderingContext2D,
  category: MarkerCategory,
  x: number,
  y: number,
  size: number,
  highlighted = false
) {
  const meta = getCategoryMeta(category);
  const r = size * 0.5;

  ctx.save();
  ctx.translate(x, y);

  // Crisp dark circular badge backing
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(0, 0, r + (highlighted ? 2.5 : 1), 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = highlighted ? '#ffffff' : meta.color;
  ctx.lineWidth = highlighted ? 2 : 1.35;
  ctx.stroke();

  const s = r * 0.62;
  ctx.fillStyle = meta.color;
  ctx.strokeStyle = meta.color;
  ctx.lineWidth = Math.max(1.2, s * 0.24);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (category) {
    case 'smartphone_store': {
      ctx.strokeRect(-s * 0.48, -s * 0.8, s * 0.96, s * 1.6);
      ctx.fillRect(-s * 0.22, s * 0.48, s * 0.44, s * 0.14);
      break;
    }
    case 'hotel': {
      ctx.fillRect(-s * 0.85, s * 0.05, s * 1.7, s * 0.35);
      ctx.fillRect(-s * 0.85, -s * 0.55, s * 0.25, s * 0.95);
      ctx.fillRect(s * 0.6, -s * 0.15, s * 0.25, s * 0.55);
      ctx.fillRect(-s * 0.52, -s * 0.35, s * 0.45, s * 0.3);
      break;
    }
    case 'gun_shop': {
      // Crisp pistol silhouette
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, -s * 0.35);
      ctx.lineTo(s * 0.85, -s * 0.35);
      ctx.lineTo(s * 0.85, 0);
      ctx.lineTo(-s * 0.15, 0);
      ctx.lineTo(-s * 0.4, s * 0.72);
      ctx.lineTo(-s * 0.78, s * 0.66);
      ctx.lineTo(-s * 0.58, 0);
      ctx.lineTo(-s * 0.85, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'girlfriend_house': {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.72);
      ctx.bezierCurveTo(-s * 1.0, s * 0.1, -s * 0.9, -s * 0.75, 0, -s * 0.2);
      ctx.bezierCurveTo(s * 0.9, -s * 0.75, s * 1.0, s * 0.1, 0, s * 0.72);
      ctx.fill();
      break;
    }
    case 'dealer': {
      ctx.fillRect(-s * 0.75, -s * 0.3, s * 1.5, s * 0.95);
      ctx.strokeRect(-s * 0.32, -s * 0.62, s * 0.64, s * 0.32);
      break;
    }
    case 'car_wash': {
      // Car body + water droplets
      ctx.fillRect(-s * 0.72, s * 0.05, s * 1.44, s * 0.46);
      ctx.fillRect(-s * 0.45, -s * 0.32, s * 0.9, s * 0.38);
      ctx.fillStyle = '#7dd3fc';
      [-0.45, 0, 0.45].forEach((dx) => {
        ctx.beginPath();
        ctx.arc(s * dx, -s * 0.65, s * 0.14, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 'barber': {
      // Scissors blades + finger rings
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, -s * 0.65);
      ctx.lineTo(s * 0.55, s * 0.55);
      ctx.moveTo(s * 0.5, -s * 0.65);
      ctx.lineTo(-s * 0.55, s * 0.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-s * 0.55, s * 0.6, s * 0.22, 0, Math.PI * 2);
      ctx.arc(s * 0.55, s * 0.6, s * 0.22, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'clothing_store': {
      // T-shirt silhouette
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, -s * 0.65);
      ctx.lineTo(-s * 0.9, -s * 0.25);
      ctx.lineTo(-s * 0.65, s * 0.05);
      ctx.lineTo(-s * 0.45, -s * 0.12);
      ctx.lineTo(-s * 0.45, s * 0.75);
      ctx.lineTo(s * 0.45, s * 0.75);
      ctx.lineTo(s * 0.45, -s * 0.12);
      ctx.lineTo(s * 0.65, s * 0.05);
      ctx.lineTo(s * 0.9, -s * 0.25);
      ctx.lineTo(s * 0.42, -s * 0.65);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'shoe_store': {
      // Sneaker profile
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, -s * 0.45);
      ctx.lineTo(-s * 0.2, -s * 0.45);
      ctx.lineTo(s * 0.15, 0);
      ctx.lineTo(s * 0.85, s * 0.18);
      ctx.lineTo(s * 0.85, s * 0.55);
      ctx.lineTo(-s * 0.75, s * 0.55);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'restaurant': {
      // Fork & knife
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, -s * 0.7);
      ctx.lineTo(-s * 0.42, s * 0.72);
      ctx.moveTo(-s * 0.6, -s * 0.7);
      ctx.lineTo(-s * 0.6, -s * 0.12);
      ctx.moveTo(-s * 0.24, -s * 0.7);
      ctx.lineTo(-s * 0.24, -s * 0.12);
      ctx.moveTo(s * 0.4, -s * 0.7);
      ctx.lineTo(s * 0.4, s * 0.72);
      ctx.stroke();
      break;
    }
    case 'grocery_store': {
      ctx.strokeRect(-s * 0.68, -s * 0.15, s * 1.36, s * 0.75);
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, -s * 0.15);
      ctx.lineTo(0, -s * 0.7);
      ctx.lineTo(s * 0.42, -s * 0.15);
      ctx.stroke();
      break;
    }
    case 'bank':
    case 'atm': {
      ctx.font = `bold ${Math.round(size * 0.62)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 1);
      break;
    }
    case 'hospital': {
      ctx.fillRect(-s * 0.24, -s * 0.75, s * 0.48, s * 1.5);
      ctx.fillRect(-s * 0.75, -s * 0.24, s * 1.5, s * 0.48);
      break;
    }
    case 'police': {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.lineTo(s * 0.68, -s * 0.48);
      ctx.lineTo(s * 0.56, s * 0.35);
      ctx.lineTo(0, s * 0.82);
      ctx.lineTo(-s * 0.56, s * 0.35);
      ctx.lineTo(-s * 0.68, -s * 0.48);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'prison': {
      ctx.strokeRect(-s * 0.7, -s * 0.68, s * 1.4, s * 1.36);
      [-0.35, 0, 0.35].forEach((bx) => {
        ctx.beginPath();
        ctx.moveTo(s * bx, -s * 0.68);
        ctx.lineTo(s * bx, s * 0.68);
        ctx.stroke();
      });
      break;
    }
    case 'garage': {
      // Wrench
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, s * 0.55);
      ctx.lineTo(s * 0.4, -s * 0.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.48, -s * 0.48, s * 0.28, 0.5, Math.PI * 2 - 0.5);
      ctx.stroke();
      break;
    }
    case 'fuel': {
      ctx.fillRect(-s * 0.52, -s * 0.65, s * 0.88, s * 1.35);
      ctx.fillStyle = '#090d16';
      ctx.fillRect(-s * 0.34, -s * 0.45, s * 0.52, s * 0.42);
      ctx.strokeStyle = meta.color;
      ctx.beginPath();
      ctx.moveTo(s * 0.38, -s * 0.3);
      ctx.lineTo(s * 0.72, -s * 0.3);
      ctx.lineTo(s * 0.72, s * 0.45);
      ctx.stroke();
      break;
    }
    case 'airport': {
      // Airplane silhouette
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.85);
      ctx.lineTo(s * 0.18, -s * 0.2);
      ctx.lineTo(s * 0.85, s * 0.2);
      ctx.lineTo(s * 0.85, s * 0.38);
      ctx.lineTo(s * 0.16, s * 0.18);
      ctx.lineTo(s * 0.16, s * 0.65);
      ctx.lineTo(s * 0.38, s * 0.82);
      ctx.lineTo(-s * 0.38, s * 0.82);
      ctx.lineTo(-s * 0.16, s * 0.65);
      ctx.lineTo(-s * 0.16, s * 0.18);
      ctx.lineTo(-s * 0.85, s * 0.38);
      ctx.lineTo(-s * 0.85, s * 0.2);
      ctx.lineTo(-s * 0.18, -s * 0.2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'helipad': {
      ctx.font = `bold ${Math.round(size * 0.56)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('H', 0, 1);
      break;
    }
    case 'marina': {
      // Anchor
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.65);
      ctx.lineTo(0, s * 0.65);
      ctx.moveTo(-s * 0.42, -s * 0.25);
      ctx.lineTo(s * 0.42, -s * 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, s * 0.18, s * 0.56, 0.2, Math.PI - 0.2);
      ctx.stroke();
      break;
    }
    case 'mission': {
      // Star
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a1 = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const a2 = a1 + Math.PI / 5;
        ctx.lineTo(Math.cos(a1) * s * 0.85, Math.sin(a1) * s * 0.85);
        ctx.lineTo(Math.cos(a2) * s * 0.38, Math.sin(a2) * s * 0.38);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'house': {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.78);
      ctx.lineTo(s * 0.78, -s * 0.05);
      ctx.lineTo(s * 0.55, -s * 0.05);
      ctx.lineTo(s * 0.55, s * 0.72);
      ctx.lineTo(-s * 0.55, s * 0.72);
      ctx.lineTo(-s * 0.55, -s * 0.05);
      ctx.lineTo(-s * 0.78, -s * 0.05);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'dealership': {
      ctx.fillRect(-s * 0.78, -s * 0.05, s * 1.56, s * 0.45);
      ctx.fillRect(-s * 0.48, -s * 0.45, s * 0.96, s * 0.42);
      break;
    }
    case 'gym': {
      ctx.fillRect(-s * 0.8, -s * 0.45, s * 0.32, s * 0.9);
      ctx.fillRect(s * 0.48, -s * 0.45, s * 0.32, s * 0.9);
      ctx.fillRect(-s * 0.5, -s * 0.14, s * 1.0, s * 0.28);
      break;
    }
    case 'cinema': {
      ctx.fillRect(-s * 0.7, -s * 0.35, s * 1.4, s * 0.95);
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, -s * 0.42);
      ctx.lineTo(s * 0.7, -s * 0.65);
      ctx.stroke();
      break;
    }
    case 'nightclub': {
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, -s * 0.55);
      ctx.lineTo(s * 0.65, -s * 0.55);
      ctx.lineTo(0, s * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, s * 0.1);
      ctx.lineTo(0, s * 0.7);
      ctx.moveTo(-s * 0.38, s * 0.7);
      ctx.lineTo(s * 0.38, s * 0.7);
      ctx.stroke();
      break;
    }
    default: {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.55, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}
