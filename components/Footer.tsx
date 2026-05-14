export default function Footer() {
  return (
    <footer className="text-muted-foreground flex justify-center">
      <div>
        {new Date().getFullYear()} &copy; iraka.dev All rights reserved.
      </div>
    </footer>
  );
}
