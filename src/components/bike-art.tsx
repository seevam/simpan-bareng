import Image from 'next/image'

/** The bike picture, faded into the green header around it. */
export function BikeArt({
  src,
  className,
}: {
  src: '/moto-street-rider.webp' | '/moto-chainbreaker.webp'
  className: string
}) {
  return (
    <div className={`relative -mx-4 ${className}`}>
      <Image
        src={src}
        alt=""
        fill
        priority
        sizes="(max-width: 448px) 100vw, 448px"
        className="mask-t-from-75% mask-b-from-70% object-cover sm:mask-x-from-85%"
      />
    </div>
  )
}
