import { FC, HTMLAttributes } from 'react';
import { Card, CardTitle, CodeBlock } from 'idea-react';

export const Section: FC<HTMLAttributes<HTMLDivElement>> = ({
    className = '',
    title,
    children
}) => (
    <Card className={`mt-3 p-3 ${className}`} body>
        <CardTitle as="h2" className="h3" id={title}>
            {title}
        </CardTitle>

        {children}

        <CodeBlock language="tsx">{children}</CodeBlock>
    </Card>
);
