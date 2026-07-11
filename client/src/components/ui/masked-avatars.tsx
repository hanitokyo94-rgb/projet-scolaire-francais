"use client"
import React, { useState } from "react"
import { cn } from "@/lib/utils"
import { motion } from "framer-motion"

interface Avatar {
    avatar: string
    name: string
}

export interface MaskedAvatarsProps {
    avatars?: Avatar[]
    size?: number // avatar size (responsive base)
    border?: number
    column?: number
    movement?: number // hover lift sensitivity
    transition?: number // animation duration
    ltr?: boolean
    ringed?: boolean
    offset?: number // text ring rotation offset (unused in SVG version)
    blurOnRest?: boolean
    max?: number // maximum number of avatars to show
    className?: string
}

const defaultAvatars: Avatar[] = [
    { avatar: "https://i.pravatar.cc/150?u=a", name: "Garou" },
    { avatar: "https://i.pravatar.cc/150?u=b", name: "Johan" },
    { avatar: "https://i.pravatar.cc/150?u=c", name: "Light Yagami" },
    { avatar: "https://i.pravatar.cc/150?u=d", name: "Vegeta" },
    { avatar: "https://i.pravatar.cc/150?u=e", name: "L" },
]

export function MaskedAvatars({
    avatars = defaultAvatars,
    size = 70,
    border = 8,
    column = 40,
    movement = 0.72,
    transition = 0.18,
    ringed = true,
    blurOnRest = true,
    max = 5,
    className
}: MaskedAvatarsProps) {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

    const displayAvatars = React.useMemo(() => avatars.slice(0, max), [avatars, max])
    const extraCount = React.useMemo(() => Math.max(0, avatars.length - max), [avatars, max])

    // Optimize derived values with useMemo
    const { dynamicSize, maskImage } = React.useMemo(() => {
        const dynamicSize = `clamp(${size - 10}px, ${size}px, ${size + 20}px)`
        const circle = (border * 2 + size) / 2
        const radX = circle - column - border
        const maskImage = `radial-gradient(${circle}px ${circle}px at ${radX}px 50%, transparent ${circle - 0.5}px, white ${circle}px)`
        return { dynamicSize, maskImage }
    }, [size, border, column])

    const transitionConfig = React.useMemo(() => ({
        type: "spring" as const,
        stiffness: 260,
        damping: 20,
    }), [])

    return (
        <div
            className={cn("relative flex items-center overflow-visible", className)}
            style={{
                gap: `min(6vw, ${size * 0.5}px)`,
                "--size": dynamicSize,
            } as React.CSSProperties}
            role="group"
            aria-label="Animated avatar group"
        >
            <div className="relative flex items-center overflow-visible">
                <ul
                    className="m-0 p-0 list-none grid grid-flow-col content-end overflow-visible"
                    style={{
                        height: column,
                        gridAutoColumns: column,
                        transform: `translateX(${(size - column) * 0.5}px)`,
                    }}
                    role="list"
                >
                    {displayAvatars.map((person, index) => {
                        const isHovered = hoveredIndex === index
                        const isPrevHovered = hoveredIndex === index - 1

                        const baseOffset = -size * 1.5
                        const moveOffset = size * movement

                        const maskPosition = isPrevHovered
                            ? `0 ${baseOffset - moveOffset}px`
                            : isHovered
                                ? `0 ${baseOffset + moveOffset}px`
                                : `0 ${baseOffset}px`

                        return (
                            <motion.li
                                key={index}
                                className="relative grid content-end outline-none pointer-events-none will-change-transform overflow-visible"
                                role="listitem"
                                style={{
                                    width: dynamicSize,
                                    aspectRatio: "1/3",
                                    transform: `translate(
                    ${(size - column) * -0.5}px,
                    ${(size - column) * 0.5}px
                  )`,
                                    zIndex: displayAvatars.length + (extraCount ? 1 : 0) - index,
                                }}
                                tabIndex={0}
                                aria-label={`Avatar of ${person.name}`}
                                onMouseEnter={() => setHoveredIndex(index)}
                                onMouseLeave={() => setHoveredIndex(null)}
                                onFocus={() => setHoveredIndex(index)}
                                onBlur={() => setHoveredIndex(null)}
                                onTouchStart={() => setHoveredIndex(index)}
                            >
                                {ringed && (
                                    <motion.div
                                        className="absolute pointer-events-none overflow-visible flex items-center justify-center"
                                        aria-hidden="true"
                                        initial={{ opacity: 0, y: 4, scale: 0.9 }}
                                        animate={{
                                            opacity: isHovered ? 1 : 0,
                                            y: isHovered ? -size * 0.45 : -size * 0.1,
                                            scale: isHovered ? 1.05 : 0.9,
                                        }}
                                        transition={transitionConfig}
                                        style={{
                                            width: size * 1.5,
                                            height: size * 1.5,
                                            left: "50%",
                                            bottom: size * 0.35,
                                            x: "-50%",
                                            zIndex: 50,
                                        }}
                                    >
                                        <svg viewBox="0 0 100 100" className="absolute overflow-visible w-full h-full">
                                            <defs>
                                                <path id={`arc-${index}`} d="M 12,50 A 38,38 0 0,1 88,50" fill="none" />
                                            </defs>
                                            <text className="fill-white dark:fill-white font-mono font-bold text-[9px] tracking-wider" style={{ textAnchor: "middle" }}>
                                                <textPath href={`#arc-${index}`} startOffset="50%">
                                                    {person.name.toUpperCase()}
                                                </textPath>
                                            </text>
                                        </svg>
                                    </motion.div>
                                )}

                                <div className="avatar-holder absolute inset-0 grid content-end overflow-visible">
                                    <motion.span
                                        className={cn(
                                            "avatar inline-block w-full aspect-square rounded-full relative overflow-hidden pointer-events-auto border-[3px] border-background will-change-transform",
                                            "focus:ring-2 focus:ring-offset-2 focus:ring-foreground"
                                        )}
                                        role="img"
                                        aria-label={person.name}
                                        style={{
                                            maskImage: index === 0 ? "none" : maskImage,
                                            WebkitMaskImage: index === 0 ? "none" : maskImage,
                                            maskSize: "100% 400%",
                                            WebkitMaskSize: "100% 400%",
                                            maskRepeat: "no-repeat",
                                        }}
                                        animate={{
                                            maskPosition: index === 0 ? "0 0" : maskPosition,
                                            y: isHovered ? -movement * 100 + "%" : "0%",
                                            scale: isHovered ? 1.05 : 1,
                                            opacity:
                                                hoveredIndex !== null && hoveredIndex !== index
                                                    ? 0.7
                                                    : 1,
                                        }}
                                        transition={transitionConfig}
                                    >
                                        <img
                                            src={person.avatar}
                                            alt={person.name}
                                            className="absolute inset-0 w-full h-full object-cover bg-muted"
                                        />
                                    </motion.span>
                                </div>

                                {/* Hover/Tap Hit Area */}
                                <div className="absolute bottom-0 w-full aspect-square pointer-events-auto" />
                            </motion.li>
                        )
                    })}

                    {extraCount > 0 && (
                        <motion.li
                            key="extra"
                            className="relative grid content-end outline-none pointer-events-none will-change-transform overflow-visible"
                            role="listitem"
                            style={{
                                width: dynamicSize,
                                aspectRatio: "1/3",
                                transform: `translate(
                  ${(size - column) * -0.5}px,
                  ${(size - column) * 0.5}px
                )`,
                                zIndex: 0,
                            }}
                        >
                            <div className="avatar-holder absolute inset-0 grid content-end overflow-visible">
                                <span
                                    className={cn(
                                        "avatar inline-block w-full aspect-square rounded-full relative overflow-hidden pointer-events-auto border-[3px] border-background flex items-center justify-center text-[10px] font-extrabold font-mono",
                                        "focus:ring-2 focus:ring-offset-2 focus:ring-foreground"
                                    )}
                                    style={{
                                        maskImage: maskImage,
                                        WebkitMaskImage: maskImage,
                                        maskSize: "100% 400%",
                                        WebkitMaskSize: "100% 400%",
                                        maskRepeat: "no-repeat",
                                        background: "rgba(142, 142, 147, 0.25)",
                                        borderColor: "rgba(255, 255, 255, 0.1)",
                                        color: "#8E8E93"
                                    }}
                                >
                                    +{extraCount}
                                </span>
                            </div>
                        </motion.li>
                    )}
                </ul>
            </div>
        </div>
    )
}

export default MaskedAvatars;
