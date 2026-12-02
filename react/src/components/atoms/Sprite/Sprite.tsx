


import berliozSprite from "@assets/images/cats_sprites/berlioz.png";
import toulouseSprite from "@assets/images/cats_sprites/toulouse.png";
import { CSSProperties, useEffect, useState } from "react";
import { catsStepsVariations, SpriteActionVariants } from "./CatSpritesStepsVariations";

interface SpriteProps {
    catVariant: "toulouse" | "berlioz"
    actionVariant: SpriteActionVariants
}

export default function Sprite({ catVariant: variant, actionVariant }: SpriteProps) {
    const { rowNumber, animationSteps, frameDuration } = catsStepsVariations[actionVariant];
    const imgSrc = variant === "toulouse" ? toulouseSprite : berliozSprite;

    const size = 64; // Taille du sprite en pixels

    // La frame courante est mémorisée par action : une action démarre à la frame 0,
    // puis reprend là où elle s'était arrêtée si on y revient (animations cycliques).
    const [stepByAction, setStepByAction] = useState<Record<string, number>>({});
    const currentStep = stepByAction[actionVariant] ?? 0;

    useEffect(() => {
        const intervalId = setInterval(() => {
            setStepByAction((previousSteps) => ({
                ...previousSteps,
                [actionVariant]: ((previousSteps[actionVariant] ?? 0) + 1) % animationSteps,
            }));
        }, frameDuration);

        return () => clearInterval(intervalId);
    }, [actionVariant, animationSteps, frameDuration]);

    const [offsetX, offsetY] = [
        currentStep * size, // Décalage horizontal basé sur le step actuel
        (rowNumber - 1) * size // Décalage vertical basé sur le rowNumber (rowNumber commence à 1 car on est des humains qui comptons)
    ];

    const styles: CSSProperties = {
        display: "inline-block",
        width: `${size}px`,
        height: `${size}px`,
        backgroundImage: `url(${imgSrc})`,
        backgroundPosition: `-${offsetX}px -${offsetY}px`,
        backgroundRepeat: "no-repeat",
        imageRendering: "pixelated", // Empêche le flou/flicker sur le pixel art
        transform: "translateZ(0)", // Force l'accélération matérielle GPU pour des transitions fluides
        willChange: "background-position",
    };


    return <span style={styles} ></span>;
}