import React, { useEffect, useRef, useState } from 'react';
import { Trophy, Unlock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Achievement {
  id: string;
  name: string;
  description: string;
  icon?: string;
  game?: string;
}

interface AchievementNotificationProps {
  achievement: Achievement | null;
  onDismiss: () => void;
}

export const AchievementNotification: React.FC<AchievementNotificationProps> = ({
  achievement,
  onDismiss
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (achievement) {
      setIsVisible(true);
      const timer = setTimeout(() => {
        setIsVisible(false);
        dismissTimerRef.current = setTimeout(onDismiss, 300);
      }, 5000);
      return () => {
        clearTimeout(timer);
        if (dismissTimerRef.current) {
          clearTimeout(dismissTimerRef.current);
        }
      };
    }
  }, [achievement, onDismiss]);

  if (!achievement) return null;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className="fixed top-8 right-8 z-50 pointer-events-none"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          initial={{ x: 400, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 400, opacity: 0 }}
          transition={{ type: 'spring', damping: 20, stiffness: 300 }}
        >
          <div className="kit-toast">
            <div className="kit-toast__plate skin-plate">
              <Unlock aria-hidden="true" />
              <h3>ACHIEVEMENT UNLOCKED</h3>
            </div>

            <div className="kit-toast__body">
              <h2 className="flex items-center gap-2 text-[color:var(--matrix-light)] font-mono text-base mb-1 tracking-wider">
                {achievement.icon ? (
                  <span aria-hidden="true">{achievement.icon}</span>
                ) : (
                  <Trophy className="w-4 h-4 text-green-500" aria-hidden="true" />
                )}
                {achievement.name}
              </h2>
              <p className="text-green-300/80 font-mono text-sm leading-relaxed">
                {achievement.description}
              </p>
              {achievement.game && (
                <p className="text-green-500/60 font-mono text-xs mt-1">
                  {achievement.game}
                </p>
              )}

              {/* Progress bar */}
              <motion.div
                className="absolute bottom-0 left-0 h-1 bg-green-500"
                initial={{ width: '100%' }}
                animate={{ width: '0%' }}
                transition={{ duration: 5, ease: 'linear' }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// Achievement notification queue component
interface AchievementQueueProps {
  achievements: Achievement[];
  onDismiss: (index: number) => void;
}

export const AchievementQueue: React.FC<AchievementQueueProps> = ({
  achievements,
  onDismiss
}) => {
  return (
    <div className="fixed top-8 right-8 z-50 space-y-4" role="status" aria-live="polite">
      {achievements.map((achievement, index) => (
        <motion.div
          key={`${achievement.id}-${index}`}
          initial={{ x: 400, opacity: 0 }}
          animate={{ 
            x: 0, 
            opacity: 1,
            y: index * 10
          }}
          exit={{ x: 400, opacity: 0 }}
          transition={{ 
            type: 'spring', 
            damping: 20, 
            stiffness: 300,
            delay: index * 0.1
          }}
        >
          <AchievementNotification
            achievement={achievement}
            onDismiss={() => onDismiss(index)}
          />
        </motion.div>
      ))}
    </div>
  );
};